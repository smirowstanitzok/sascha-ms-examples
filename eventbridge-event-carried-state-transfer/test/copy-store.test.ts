// test/copy-store.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import type { PutCommand } from '@aws-sdk/lib-dynamodb';
import { saveIfNewer } from '../src/copy-store.js';
import type { ConcertState } from '../src/concert-event.js';

// Fake table that evaluates the condition like DynamoDB would
function fakeTable() {
  const items = new Map<string, ConcertState>();
  const ddb = {
    send: async (command: PutCommand) => {
      const item = command.input.Item as ConcertState;
      const stored = items.get(item.concertId);
      if (stored && stored.version >= item.version) {
        throw new ConditionalCheckFailedException({ message: 'The conditional request failed', $metadata: {} });
      }
      items.set(item.concertId, item);
      return {};
    },
  };
  return { items, ddb: ddb as never };
}

const base: ConcertState = {
  concertId: 'c-7',
  version: 1,
  title: 'Choir night',
  startsAt: '2027-05-01T20:00:00Z',
  venue: 'Old church',
  priceCents: 2500,
  status: 'ON_SALE',
};

test('saves a new concert', async () => {
  const { items, ddb } = fakeTable();
  assert.equal(await saveIfNewer(ddb, 'copy', base, 't1'), 'saved');
  assert.equal(items.get('c-7')?.version, 1);
});

test('ignores a duplicate event', async () => {
  const { ddb } = fakeTable();
  await saveIfNewer(ddb, 'copy', base, 't1');
  assert.equal(await saveIfNewer(ddb, 'copy', base, 't2'), 'ignored');
});

test('keeps the newer state when events arrive out of order', async () => {
  const { items, ddb } = fakeTable();
  await saveIfNewer(ddb, 'copy', { ...base, version: 3, status: 'SOLD_OUT' }, 't1');
  assert.equal(await saveIfNewer(ddb, 'copy', { ...base, version: 2, priceCents: 2900 }, 't2'), 'ignored');
  assert.equal(items.get('c-7')?.status, 'SOLD_OUT');
});
