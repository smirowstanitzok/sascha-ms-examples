// src/token-store.ts
// Storage for token pairs with optimistic locking and a short refresh lease.

import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import type { TokenSet } from "./github-oauth.js";

export interface TokenRecord extends TokenSet {
  userId: string;
  version: number;
  leaseUntil: number; // epoch ms, 0 = no lease
  needsReauth: boolean;
}

export interface TokenStore {
  get(userId: string): Promise<TokenRecord | undefined>;
  /** Takes the refresh lease if no one else holds it. Returns false if it is taken. */
  tryAcquireLease(userId: string, version: number, leaseUntil: number, now: number): Promise<boolean>;
  /** Saves new tokens, bumps the version and releases the lease. */
  saveRefreshed(userId: string, version: number, tokens: TokenSet): Promise<void>;
  /** Marks the user for re-authentication and releases the lease. */
  markNeedsReauth(userId: string, version: number): Promise<void>;
}

export class InMemoryTokenStore implements TokenStore {
  private readonly items = new Map<string, TokenRecord>();

  put(record: TokenRecord): void {
    this.items.set(record.userId, { ...record });
  }

  async get(userId: string): Promise<TokenRecord | undefined> {
    const item = this.items.get(userId);
    return item ? { ...item } : undefined;
  }

  async tryAcquireLease(userId: string, version: number, leaseUntil: number, now: number): Promise<boolean> {
    const item = this.items.get(userId);
    if (!item || item.version !== version || item.leaseUntil > now) return false;
    item.leaseUntil = leaseUntil;
    return true;
  }

  async saveRefreshed(userId: string, version: number, tokens: TokenSet): Promise<void> {
    const item = this.items.get(userId);
    if (!item || item.version !== version) throw new Error("Version conflict");
    Object.assign(item, tokens, { version: version + 1, leaseUntil: 0, needsReauth: false });
  }

  async markNeedsReauth(userId: string, version: number): Promise<void> {
    const item = this.items.get(userId);
    if (!item || item.version !== version) return;
    Object.assign(item, { version: version + 1, leaseUntil: 0, needsReauth: true });
  }
}

export class DynamoTokenStore implements TokenStore {
  private readonly doc: DynamoDBDocumentClient;

  constructor(private readonly tableName: string, client = new DynamoDBClient({})) {
    this.doc = DynamoDBDocumentClient.from(client);
  }

  /** Called by your OAuth callback after the first sign-in (or a new sign-in). */
  async saveInitial(userId: string, tokens: TokenSet): Promise<void> {
    const current = await this.get(userId);
    const record: TokenRecord = {
      userId,
      ...tokens,
      version: (current?.version ?? 0) + 1,
      leaseUntil: 0,
      needsReauth: false,
    };
    await this.doc.send(new PutCommand({ TableName: this.tableName, Item: record }));
  }

  async get(userId: string): Promise<TokenRecord | undefined> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: { userId }, ConsistentRead: true }),
    );
    return res.Item as TokenRecord | undefined;
  }

  async tryAcquireLease(userId: string, version: number, leaseUntil: number, now: number): Promise<boolean> {
    try {
      await this.doc.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { userId },
          UpdateExpression: "SET leaseUntil = :lease",
          ConditionExpression: "#ver = :v AND leaseUntil < :now",
          ExpressionAttributeNames: { "#ver": "version" },
          ExpressionAttributeValues: { ":lease": leaseUntil, ":v": version, ":now": now },
        }),
      );
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return false;
      throw err;
    }
  }

  async saveRefreshed(userId: string, version: number, tokens: TokenSet): Promise<void> {
    await this.doc.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: { userId },
        UpdateExpression:
          "SET accessToken = :at, accessTokenExpiresAt = :ate, refreshToken = :rt, " +
          "refreshTokenExpiresAt = :rte, #ver = :next, leaseUntil = :zero, needsReauth = :false",
        ConditionExpression: "#ver = :v",
        ExpressionAttributeNames: { "#ver": "version" },
        ExpressionAttributeValues: {
          ":at": tokens.accessToken,
          ":ate": tokens.accessTokenExpiresAt,
          ":rt": tokens.refreshToken,
          ":rte": tokens.refreshTokenExpiresAt,
          ":next": version + 1,
          ":zero": 0,
          ":false": false,
          ":v": version,
        },
      }),
    );
  }

  async markNeedsReauth(userId: string, version: number): Promise<void> {
    try {
      await this.doc.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: { userId },
          UpdateExpression: "SET needsReauth = :true, leaseUntil = :zero, #ver = :next",
          ConditionExpression: "#ver = :v",
          ExpressionAttributeNames: { "#ver": "version" },
          ExpressionAttributeValues: { ":true": true, ":zero": 0, ":next": version + 1, ":v": version },
        }),
      );
    } catch (err) {
      if (!(err instanceof ConditionalCheckFailedException)) throw err;
    }
  }
}
