// test/handlers.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler as validate } from '../src/handlers/validate-booking.ts';
import { handler as quote } from '../src/handlers/calculate-quote.ts';

test('valid booking passes through', async () => {
  const input = { bookingId: 'b-1', bikeType: 'ebike', hours: 3 } as const;
  assert.deepEqual(await validate(input), input);
});

test('unknown bike type is rejected', async () => {
  await assert.rejects(validate({ bookingId: 'b-2', bikeType: 'tandem' as never, hours: 2 }), /unknown bike type/);
});

test('day rate caps a day at 8 hours', async () => {
  const result = await quote({ bookingId: 'b-3', bikeType: 'city', hours: 30 });
  // 1 day (8 h) + 6 h = 14 billable hours at 3 EUR
  assert.equal(result.priceCents, 4200);
});
