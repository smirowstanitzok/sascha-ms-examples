// src/publisher.ts
// Lambda on the catalog table stream: publishes updates and deletions in stream order.
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { DynamoDBBatchResponse, DynamoDBStreamEvent } from 'aws-lambda';
import { toEventEntry } from './to-event.js';

const eventBridge = new EventBridgeClient({});
const busName = process.env.BUS_NAME!;

export const handler = async (event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> => {
  for (const record of event.Records) {
    try {
      const entry = toEventEntry(record, busName);
      if (!entry) continue;
      const result = await eventBridge.send(new PutEventsCommand({ Entries: [entry] }));
      if (result.FailedEntryCount) throw new Error(`PutEvents failed: ${result.Entries?.[0]?.ErrorCode}`);
    } catch (error) {
      console.error('Publishing failed', { sequence: record.dynamodb?.SequenceNumber, error });
      // Stop here: a deletion must never overtake the update before it (or the other way round).
      return { batchItemFailures: [{ itemIdentifier: record.dynamodb!.SequenceNumber! }] };
    }
  }
  return { batchItemFailures: [] };
};
