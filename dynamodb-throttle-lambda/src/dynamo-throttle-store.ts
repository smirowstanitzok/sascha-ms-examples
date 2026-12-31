// src/dynamo-throttle-store.ts
// Keeps the throttle state per key in DynamoDB, protected by conditional writes.
import {
  ConditionalCheckFailedException,
  DynamoDBClient,
  GetItemCommand,
  UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import type { ThrottleStore } from './throttle.js';

const n = (value: number) => ({ N: String(value) });

export class DynamoThrottleStore implements ThrottleStore {
  constructor(
    private readonly client: DynamoDBClient,
    private readonly tableName: string,
  ) {}

  async tryStartWindow(key: string, now: number, windowMs: number) {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: { pk: { S: key } },
          UpdateExpression: 'SET lastRunAt = :now REMOVE trailingAt, trailingBy',
          ConditionExpression: 'attribute_not_exists(lastRunAt) OR lastRunAt <= :cutoff',
          ExpressionAttributeValues: { ':now': n(now), ':cutoff': n(now - windowMs) },
          // Returns the stored item if the condition fails, without a second read.
          ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
        }),
      );
      return { started: true as const };
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        const lastRunAt = Number(err.Item?.lastRunAt?.N);
        if (!Number.isFinite(lastRunAt)) throw new Error(`No lastRunAt found for ${key}`);
        return { started: false as const, lastRunAt };
      }
      throw err;
    }
  }

  async tryScheduleTrailing(key: string, lastRunAt: number, dueAt: number, requestId: string) {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: { pk: { S: key } },
          UpdateExpression: 'SET trailingAt = :due, trailingBy = :req',
          // Only schedule if this window has no trailing run yet.
          // A retry of the same request (trailingBy) may schedule again.
          ConditionExpression:
            'lastRunAt = :last AND (attribute_not_exists(trailingAt) OR trailingAt < :due OR trailingBy = :req)',
          ExpressionAttributeValues: { ':last': n(lastRunAt), ':due': n(dueAt), ':req': { S: requestId } },
        }),
      );
      return true;
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return false;
      throw err;
    }
  }

  async isTrailingPending(key: string, dueAt: number) {
    const res = await this.client.send(
      new GetItemCommand({
        TableName: this.tableName,
        Key: { pk: { S: key } },
        ConsistentRead: true,
      }),
    );
    return res.Item?.trailingAt?.N === String(dueAt);
  }

  async finishTrailing(key: string, dueAt: number, now: number) {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: this.tableName,
          Key: { pk: { S: key } },
          UpdateExpression: 'SET lastRunAt = :now REMOVE trailingAt, trailingBy',
          ConditionExpression: 'trailingAt = :due',
          ExpressionAttributeValues: { ':now': n(now), ':due': n(dueAt) },
        }),
      );
    } catch (err) {
      // A new window has already removed the trailing run: nothing to do.
      if (!(err instanceof ConditionalCheckFailedException)) throw err;
    }
  }
}
