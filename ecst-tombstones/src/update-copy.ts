// src/update-copy.ts
// Lambda behind the EventBridge rule: one function for both event types.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import { DELETED, UPDATED, parseConcertDeleted, parseConcertState } from './concert-events.js';
import { saveIfNewer, saveTombstone } from './copy-store.js';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.COPY_TABLE!;

export const handler = async (event: EventBridgeEvent<string, unknown>) => {
  const now = new Date();
  if (event['detail-type'] === UPDATED) {
    const state = parseConcertState(event.detail);
    const result = await saveIfNewer(db, tableName, state, now.toISOString());
    console.log(JSON.stringify({ type: UPDATED, concertId: state.concertId, version: state.version, result }));
    return result;
  }
  if (event['detail-type'] === DELETED) {
    const deleted = parseConcertDeleted(event.detail);
    const result = await saveTombstone(db, tableName, deleted, now);
    console.log(JSON.stringify({ type: DELETED, concertId: deleted.concertId, version: deleted.version, result }));
    return result;
  }
  throw new Error(`Unexpected detail-type ${event['detail-type']}`);
};
