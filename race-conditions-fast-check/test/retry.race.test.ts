// test/retry.race.test.ts
import { fc, test } from '@fast-check/vitest';
import { expect } from 'vitest';
import { InMemorySeatStore } from '../src/in-memory-seat-store.js';
import { SeatReservations } from '../src/reservations.js';
import { scheduledStore } from './scheduled-store.js';

test.prop([fc.scheduler()], { numRuns: 500 })('duplicate cancellation never overwrites a new reservation', async (s) => {
  const store = new InMemorySeatStore([{ seatId: 'A1', holder: 'anna', version: 1 }]);
  const service = new SeatReservations(scheduledStore(store, s));

  // anna cancels, the client retries the request; at the same time ben wants the seat
  const first = service.release('A1', 'anna');
  const retry = service.release('A1', 'anna');
  const ben = service.reserve('A1', 'ben');
  await s.waitIdle();
  await Promise.all([first, retry]);

  if ((await ben).ok) {
    expect((await store.get('A1'))?.holder).toBe('ben');
  }
});
