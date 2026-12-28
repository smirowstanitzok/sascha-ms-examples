// src/update-copy.ts
// Lambda behind the EventBridge rule: keeps the local copy up to date.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { EventBridgeEvent } from 'aws-lambda';
import { parseConcertState } from './concert-event.js';
import { saveIfNewer } from './copy-store.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.COPY_TABLE!;

export const handler = async (event: EventBridgeEvent<'ConcertUpdated', unknown>) => {
  const state = parseConcertState(event.detail);
  const result = await saveIfNewer(ddb, tableName, state, new Date().toISOString());
  console.log(JSON.stringify({ concertId: state.concertId, version: state.version, result }));
  return result;
};
