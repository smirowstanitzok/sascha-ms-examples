// src/order-store.ts
import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { OrderState } from "./order-machine.js";

export type StoredOrder = { state: OrderState; version: number };

export class VersionConflictError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} was changed in the meantime`);
    this.name = "VersionConflictError";
  }
}

// The interface applyEvent works against – replaced by a fake in tests.
export interface OrderStore {
  get(orderId: string): Promise<StoredOrder | undefined>;
  create(state: OrderState): Promise<void>;
  save(state: OrderState, expectedVersion: number): Promise<void>;
}

export class DynamoOrderStore implements OrderStore {
  constructor(
    private readonly tableName: string,
    private readonly doc = DynamoDBDocumentClient.from(new DynamoDBClient({})),
  ) {}

  async get(orderId: string): Promise<StoredOrder | undefined> {
    const res = await this.doc.send(
      new GetCommand({ TableName: this.tableName, Key: { orderId }, ConsistentRead: true }),
    );
    if (!res.Item) return undefined;
    const { version, updatedAt: _updatedAt, ...state } = res.Item;
    return { state: state as OrderState, version: Number(version) };
  }

  async create(state: OrderState): Promise<void> {
    try {
      await this.doc.send(
        new PutCommand({
          TableName: this.tableName,
          Item: { ...state, version: 1, updatedAt: new Date().toISOString() },
          ConditionExpression: "attribute_not_exists(orderId)",
        }),
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) throw new VersionConflictError(state.orderId);
      throw err;
    }
  }

  // Optimistic locking: the write only succeeds if nobody has increased the version.
  async save(state: OrderState, expectedVersion: number): Promise<void> {
    try {
      await this.doc.send(
        new PutCommand({
          TableName: this.tableName,
          Item: { ...state, version: expectedVersion + 1, updatedAt: new Date().toISOString() },
          ConditionExpression: "#v = :expected",
          ExpressionAttributeNames: { "#v": "version" },
          ExpressionAttributeValues: { ":expected": expectedVersion },
        }),
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) throw new VersionConflictError(state.orderId);
      throw err;
    }
  }
}
