// test/to-event.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { marshall } from '@aws-sdk/util-dynamodb';
import type { DynamoDBRecord } from 'aws-lambda';
import { toEventEntry } from '../src/to-event.js';

const image = marshall({
  concertId: 'c-42',
  version: 3,
  title: 'Night of Strings',
  startsAt: '2027-03-01T19:30:00Z',
  venue: 'Harbour Hall',
  priceCents: 4900,
  status: 'ON_SALE',
}) as any;

test('MODIFY becomes ConcertUpdated with the full state', () => {
  const record = { eventName: 'MODIFY', dynamodb: { NewImage: image, OldImage: image } } as DynamoDBRecord;
  const entry = toEventEntry(record, 'bus')!;
  assert.equal(entry.DetailType, 'ConcertUpdated');
  assert.equal(JSON.parse(entry.Detail!).title, 'Night of Strings');
});

test('REMOVE becomes ConcertDeleted with the next version and no business data', () => {
  const record = {
    eventName: 'REMOVE',
    dynamodb: { OldImage: image, ApproximateCreationDateTime: 1799582400 },
  } as DynamoDBRecord;
  const entry = toEventEntry(record, 'bus')!;
  assert.equal(entry.DetailType, 'ConcertDeleted');
  assert.deepEqual(JSON.parse(entry.Detail!), {
    concertId: 'c-42',
    version: 4,
    deletedAt: new Date(1799582400 * 1000).toISOString(),
  });
});

test('TTL deletions in the catalog are not published', () => {
  const record = {
    eventName: 'REMOVE',
    userIdentity: { type: 'Service', principalId: 'dynamodb.amazonaws.com' },
    dynamodb: { OldImage: image },
  } as unknown as DynamoDBRecord;
  assert.equal(toEventEntry(record, 'bus'), null);
});

test('REMOVE without OldImage fails loudly', () => {
  const record = { eventName: 'REMOVE', dynamodb: { Keys: { concertId: { S: 'c-42' } } } } as DynamoDBRecord;
  assert.throws(() => toEventEntry(record, 'bus'), /NEW_AND_OLD_IMAGES/);
});
