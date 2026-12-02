// src/lease-lock.ts
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";

export interface Lease {
  lockName: string;
  ownerId: string;
  /** Increases by 1 on every successful acquisition (fencing token). */
  fence: number;
  /** Expiry time in milliseconds since 1970. */
  expiresAt: number;
}

export interface LeaseLockOptions {
  tableName: string;
  /** How long a lease is valid without renewal. */
  leaseMs: number;
  /** Clock, replaceable in tests. */
  now?: () => number;
}

export class LeaseLock {
  private readonly now: () => number;

  constructor(
    private readonly db: DynamoDBDocumentClient,
    private readonly opts: LeaseLockOptions,
  ) {
    this.now = opts.now ?? Date.now;
  }

  /** Tries to acquire the lock. Returns null if someone else holds it. */
  async tryAcquire(lockName: string, ownerId: string): Promise<Lease | null> {
    const now = this.now();
    const expiresAt = now + this.opts.leaseMs;
    try {
      const res = await this.db.send(
        new UpdateCommand({
          TableName: this.opts.tableName,
          Key: { pk: `lock#${lockName}` },
          UpdateExpression:
            "SET ownerId = :owner, expiresAt = :exp ADD fence :one",
          ConditionExpression:
            "attribute_not_exists(pk) OR attribute_not_exists(ownerId) OR expiresAt < :now",
          ExpressionAttributeValues: {
            ":owner": ownerId,
            ":exp": expiresAt,
            ":one": 1,
            ":now": now,
          },
          ReturnValues: "ALL_NEW",
        }),
      );
      return {
        lockName,
        ownerId,
        fence: Number(res.Attributes?.fence),
        expiresAt,
      };
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return null;
      throw err;
    }
  }

  /** Extends your own lease. Returns false if it has been lost in the meantime. */
  async renew(lease: Lease): Promise<boolean> {
    const now = this.now();
    const expiresAt = now + this.opts.leaseMs;
    try {
      await this.db.send(
        new UpdateCommand({
          TableName: this.opts.tableName,
          Key: { pk: `lock#${lease.lockName}` },
          UpdateExpression: "SET expiresAt = :exp",
          ConditionExpression:
            "ownerId = :owner AND fence = :fence AND expiresAt >= :now",
          ExpressionAttributeValues: {
            ":exp": expiresAt,
            ":owner": lease.ownerId,
            ":fence": lease.fence,
            ":now": now,
          },
        }),
      );
      lease.expiresAt = expiresAt;
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return false;
      throw err;
    }
  }

  /**
   * Releases the lock. The record stays in place so that the fence counter
   * keeps counting up next time instead of starting at 1 again.
   */
  async release(lease: Lease): Promise<boolean> {
    try {
      await this.db.send(
        new UpdateCommand({
          TableName: this.opts.tableName,
          Key: { pk: `lock#${lease.lockName}` },
          UpdateExpression: "REMOVE ownerId SET expiresAt = :zero",
          ConditionExpression: "ownerId = :owner AND fence = :fence",
          ExpressionAttributeValues: {
            ":owner": lease.ownerId,
            ":fence": lease.fence,
            ":zero": 0,
          },
        }),
      );
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return false;
      throw err;
    }
  }

  /**
   * Runs work only if the lock is free. Renews the lease regularly
   * and aborts via the AbortSignal if it is lost.
   */
  async withLock<T>(
    lockName: string,
    ownerId: string,
    work: (lease: Lease, signal: AbortSignal) => Promise<T>,
    heartbeatMs = Math.floor(this.opts.leaseMs / 3),
  ): Promise<{ acquired: false } | { acquired: true; result: T }> {
    const lease = await this.tryAcquire(lockName, ownerId);
    if (!lease) return { acquired: false };

    const controller = new AbortController();
    const timer = setInterval(() => {
      this.renew(lease)
        .then((ok) => {
          if (!ok) controller.abort(new Error("Lease lost"));
        })
        .catch((err) => controller.abort(err));
    }, heartbeatMs);

    try {
      const result = await work(lease, controller.signal);
      return { acquired: true, result };
    } finally {
      clearInterval(timer);
      await this.release(lease);
    }
  }
}
