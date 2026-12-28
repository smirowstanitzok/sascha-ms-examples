// test/concert-event.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConcertState } from '../src/concert-event.js';

const valid = {
  concertId: 'c-42',
  version: 3,
  title: 'Jazz at the harbour',
  startsAt: '2027-03-14T19:30:00+01:00',
  venue: 'Hall 2',
  priceCents: 3900,
  status: 'ON_SALE',
};

test('accepts a complete state', () => {
  assert.deepEqual(parseConcertState(valid), valid);
});

test('rejects a missing version', () => {
  const { version: _omitted, ...rest } = valid;
  assert.throws(() => parseConcertState(rest), /version/);
});

test('rejects an unknown status', () => {
  assert.throws(() => parseConcertState({ ...valid, status: 'POSTPONED' }), /Unknown status/);
});

test('rejects a price with decimals', () => {
  assert.throws(() => parseConcertState({ ...valid, priceCents: 39.5 }), /priceCents/);
});
