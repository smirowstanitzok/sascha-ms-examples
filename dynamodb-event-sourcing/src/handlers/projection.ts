// src/handlers/projection.ts
// Reads the event store's DynamoDB stream and maintains the BikeStatus read table.
// Copes with duplicates and gaps: fetches missing events from the event store itself.
import type { DynamoDBStreamEvent, DynamoDBBatchResponse } from 'aws-lambda';
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { initialState, replay, type BikeState } from '../domain/bike.js';
import { loadEvents } from '../event-store.js';

const EVENTS_TABLE = process.env.EVENTS_TABLE!;
const VIEW_TABLE = process.env.VIEW_TABLE!;
const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

type BikeView = BikeState & { streamId: string; lastVersion: number };

async function catchUp(streamId: string): Promise<void> {
  const current = (await doc.send(new GetCommand({ TableName: VIEW_TABLE, Key: { streamId } }))).Item as
    | BikeView
    | undefined;
  const lastVersion = current?.lastVersion ?? 0;
  const missing = await loadEvents(EVENTS_TABLE, streamId, lastVersion);
  if (missing.length === 0) return; // duplicate: already processed

  const { streamId: _s, lastVersion: _v, ...state } = current ?? { ...initialState, streamId, lastVersion: 0 };
  const next: BikeView = { ...replay(missing, state), streamId, lastVersion: missing.at(-1)!.version };

  try {
    await doc.send(
      new PutCommand({
        TableName: VIEW_TABLE,
        Item: next,
        // only write if nobody has moved the view forward in the meantime
        ConditionExpression: 'attribute_not_exists(streamId) OR lastVersion = :old',
        ExpressionAttributeValues: { ':old': lastVersion },
      }),
    );
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
    // a parallel invocation was faster – its state is at least as new
  }
}

export async function handler(event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> {
  const failures: DynamoDBBatchResponse['batchItemFailures'] = [];
  const done = new Set<string>();

  for (const record of event.Records) {
    const streamId = record.dynamodb?.Keys?.streamId?.S;
    if (!streamId || done.has(streamId)) continue; // one catch-up per stream and batch is enough
    try {
      await catchUp(streamId);
      done.add(streamId);
    } catch (err) {
      console.error('Projection failed', { streamId, err });
      failures.push({ itemIdentifier: record.dynamodb!.SequenceNumber! });
    }
  }
  return { batchItemFailures: failures };
}
