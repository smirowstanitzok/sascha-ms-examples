// test/check-booking.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBooking } from '../src/check-booking.js';
import type { ConcertState } from '../src/concert-event.js';

const concert: ConcertState = {
  concertId: 'c-1',
  version: 4,
  title: 'Brass band',
  startsAt: '2027-06-20T18:00:00Z',
  venue: 'Park stage',
  priceCents: 1800,
  status: 'ON_SALE',
};
const now = new Date('2027-01-10T12:00:00Z');

test('calculates the total from the local copy', () => {
  assert.deepEqual(evaluateBooking(concert, 3, now), { ok: true, totalCents: 5400, title: 'Brass band' });
});

test('rejects cancelled concerts', () => {
  const result = evaluateBooking({ ...concert, status: 'CANCELLED' }, 1, now);
  assert.equal(result.ok, false);
});

test('reports a missing copy clearly', () => {
  const result = evaluateBooking(undefined, 1, now);
  assert.match(result.ok ? '' : result.reason, /unknown/);
});
