// src/snapshot-store.ts
// Snapshot table: exactly one item per stream with the latest computed state
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { BikeState } from './domain/bike.js';

export type Snapshot = {
  streamId: string;
  version: number; // last event version contained in the state
  stateSchema: number; // shape of the state, see STATE_SCHEMA
  state: BikeState;
  takenAt: string;
};

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

// Eventually consistent is enough: an older snapshot only means a few more events to replay
export async function getSnapshot(table: string, streamId: string): Promise<Snapshot | undefined> {
  const res = await doc.send(new GetCommand({ TableName: table, Key: { streamId } }));
  return res.Item as Snapshot | undefined;
}

// Only ever move forward: never overwrite a newer snapshot with an older one
export async function saveSnapshot(table: string, snapshot: Snapshot): Promise<boolean> {
  try {
    await doc.send(
      new PutCommand({
        TableName: table,
        Item: snapshot,
        ConditionExpression: 'attribute_not_exists(streamId) OR version < :v OR stateSchema <> :s',
        ExpressionAttributeValues: { ':v': snapshot.version, ':s': snapshot.stateSchema },
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) return false; // someone was faster
    throw err;
  }
}
