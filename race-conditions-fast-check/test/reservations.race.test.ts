// test/reservations.race.test.ts
import { fc, test } from '@fast-check/vitest';
import { expect } from 'vitest';
import { InMemorySeatStore } from '../src/in-memory-seat-store.js';
import { SeatReservations } from '../src/reservations.js';
import { scheduledStore } from './scheduled-store.js';

test.prop([fc.scheduler()])('two concurrent reservations: exactly one wins', async (s) => {
  const store = new InMemorySeatStore();
  const service = new SeatReservations(scheduledStore(store, s));

  const anna = service.reserve('A1', 'anna');
  const ben = service.reserve('A1', 'ben');
  await s.waitIdle();

  const results = { anna: await anna, ben: await ben };
  const winners = Object.entries(results).filter(([, r]) => r.ok).map(([name]) => name);

  expect(winners).toHaveLength(1);
  expect((await store.get('A1'))?.holder).toBe(winners[0]);
});

// Deliberately small value range: one seat, two people.
// That way the requests often meet on the same item.
const request = fc.record({
  kind: fc.constantFrom('reserve', 'release'),
  customer: fc.constantFrom('anna', 'ben'),
});

test.prop([fc.scheduler(), fc.array(request, { minLength: 1, maxLength: 5 })], { numRuns: 1000 })(
  'confirmed reservations are never lost',
  async (s, requests) => {
    // Starting point: anna holds A1
    const store = new InMemorySeatStore([{ seatId: 'A1', holder: 'anna', version: 1 }]);
    const service = new SeatReservations(scheduledStore(store, s));

    // All requests start at the same time, like parallel Lambda invocations
    const running = requests.map((r) =>
      r.kind === 'reserve' ? service.reserve('A1', r.customer) : service.release('A1', r.customer),
    );
    await s.waitIdle();
    const results = await Promise.all(running);

    // Anyone with a confirmation who has not cancelled must still hold the seat
    const cancelled = new Set<string>(requests.filter((r) => r.kind === 'release').map((r) => r.customer));
    const confirmed = new Set<string>(['anna']);
    requests.forEach((r, i) => {
      if (r.kind === 'reserve' && results[i].ok) confirmed.add(r.customer);
    });
    const mustHold = [...confirmed].filter((customer) => !cancelled.has(customer));

    expect(mustHold.length).toBeLessThanOrEqual(1);
    if (mustHold.length === 1) {
      expect((await store.get('A1'))?.holder).toBe(mustHold[0]);
    }
  },
);
