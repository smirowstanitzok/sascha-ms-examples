// src/event-store.ts
// Event store on DynamoDB: pk = streamId, sk = version (1, 2, 3 …)
import { DynamoDBClient, ConditionalCheckFailedException, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { BikeEvent } from './domain/bike.js';

export type StoredEvent = BikeEvent & {
  streamId: string;
  version: number;
  occurredAt: string;
  schemaVersion: number;
};

export class ConcurrencyError extends Error {}

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

// Read all events of a stream after a version – with pagination (1 MB per query)
export async function loadEvents(table: string, streamId: string, afterVersion = 0): Promise<StoredEvent[]> {
  const events: StoredEvent[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const res = await doc.send(
      new QueryCommand({
        TableName: table,
        KeyConditionExpression: 'streamId = :s AND version > :v',
        ExpressionAttributeValues: { ':s': streamId, ':v': afterVersion },
        ConsistentRead: true,
        ExclusiveStartKey: startKey,
      }),
    );
    events.push(...((res.Items ?? []) as StoredEvent[]));
    startKey = res.LastEvaluatedKey;
  } while (startKey);
  return events;
}

// Append new events. expectedVersion = last version the caller has read.
// attribute_not_exists makes sure nobody writes the same version twice.
export async function appendEvents(
  table: string,
  streamId: string,
  expectedVersion: number,
  events: BikeEvent[],
): Promise<StoredEvent[]> {
  const now = new Date().toISOString();
  const items: StoredEvent[] = events.map((e, i) => ({
    ...e,
    streamId,
    version: expectedVersion + i + 1,
    occurredAt: now,
    schemaVersion: 1,
  }));
  const condition = 'attribute_not_exists(version)';

  try {
    if (items.length === 1) {
      await doc.send(new PutCommand({ TableName: table, Item: items[0], ConditionExpression: condition }));
    } else {
      // several events: all or nothing (max. 100 actions per transaction)
      await doc.send(
        new TransactWriteCommand({
          TransactItems: items.map((Item) => ({ Put: { TableName: table, Item, ConditionExpression: condition } })),
        }),
      );
    }
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException || err instanceof TransactionCanceledException) {
      throw new ConcurrencyError(`Stream ${streamId} was changed concurrently`);
    }
    throw err;
  }
  return items;
}
