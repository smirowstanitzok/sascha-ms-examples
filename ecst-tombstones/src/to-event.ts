// src/to-event.ts
// Turns one DynamoDB stream record of the catalog into an EventBridge entry (or none).
import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import type { PutEventsRequestEntry } from '@aws-sdk/client-eventbridge';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import type { DynamoDBRecord } from 'aws-lambda';
import { DELETED, EVENT_SOURCE, UPDATED, parseConcertState, type ConcertDeleted } from './concert-events.js';

type Image = Record<string, AttributeValue>;

// TTL deletions arrive as "service" deletions in the stream.
export function isTtlDelete(record: DynamoDBRecord): boolean {
  const who = (record as { userIdentity?: { type?: string; principalId?: string } }).userIdentity;
  return who?.type === 'Service' && who.principalId === 'dynamodb.amazonaws.com';
}

export function toEventEntry(record: DynamoDBRecord, busName: string): PutEventsRequestEntry | null {
  if (record.eventName === 'REMOVE') {
    // The catalog cleans up old concerts via TTL. Consumers expire their copies themselves.
    if (isTtlDelete(record)) return null;
    const oldImage = record.dynamodb?.OldImage;
    if (!oldImage) throw new Error('REMOVE without OldImage: is the stream view type NEW_AND_OLD_IMAGES?');
    const last = parseConcertState(unmarshall(oldImage as Image));
    const detail: ConcertDeleted = {
      concertId: last.concertId,
      version: last.version + 1,
      deletedAt: new Date((record.dynamodb?.ApproximateCreationDateTime ?? Date.now() / 1000) * 1000).toISOString(),
    };
    return { EventBusName: busName, Source: EVENT_SOURCE, DetailType: DELETED, Detail: JSON.stringify(detail) };
  }

  const newImage = record.dynamodb?.NewImage;
  if (!newImage) return null;
  const state = parseConcertState(unmarshall(newImage as Image));
  return { EventBusName: busName, Source: EVENT_SOURCE, DetailType: UPDATED, Detail: JSON.stringify(state) };
}
