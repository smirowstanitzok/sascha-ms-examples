// src/publisher.ts
// Reads the stream of the catalog table and publishes the full state as an event.
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import type { DynamoDBStreamEvent, DynamoDBBatchResponse } from 'aws-lambda';
import { DETAIL_TYPE, EVENT_SOURCE, parseConcertState } from './concert-event.js';

const eventBridge = new EventBridgeClient({});
const busName = process.env.BUS_NAME!;

export const handler = async (event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> => {
  const failures: DynamoDBBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    // Deletions are not published: the catalog cancels concerts via status instead.
    if (record.eventName === 'REMOVE' || !record.dynamodb?.NewImage) continue;
    try {
      const image = unmarshall(record.dynamodb.NewImage as Record<string, AttributeValue>);
      const state = parseConcertState(image);
      const result = await eventBridge.send(
        new PutEventsCommand({
          Entries: [
            { EventBusName: busName, Source: EVENT_SOURCE, DetailType: DETAIL_TYPE, Detail: JSON.stringify(state) },
          ],
        }),
      );
      if (result.FailedEntryCount) throw new Error(`PutEvents failed: ${result.Entries?.[0]?.ErrorCode}`);
    } catch (error) {
      console.error('Publishing failed', { sequence: record.dynamodb?.SequenceNumber, error });
      // Stop here so that later changes to the same concert do not overtake this one.
      failures.push({ itemIdentifier: record.dynamodb!.SequenceNumber! });
      break;
    }
  }
  return { batchItemFailures: failures };
};
