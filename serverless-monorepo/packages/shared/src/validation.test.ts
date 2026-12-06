// packages/shared/src/validation.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRentalRequest } from './validation.ts';

test('accepts a valid rental', () => {
  const result = parseRentalRequest(JSON.stringify({ bikeId: 'bike-042', customerId: 'customer-7', hours: 3 }));
  assert.deepEqual(result, { ok: true, value: { bikeId: 'bike-042', customerId: 'customer-7', hours: 3 } });
});

test('rejects a missing body', () => {
  const result = parseRentalRequest(undefined);
  assert.equal(result.ok, false);
});

test('rejects broken JSON', () => {
  const result = parseRentalRequest('{bikeId:');
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /not valid JSON/);
});

test('rejects rentals that are too long', () => {
  const result = parseRentalRequest(JSON.stringify({ bikeId: 'bike-042', customerId: 'customer-7', hours: 72 }));
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, /between 1 and 48/);
});
