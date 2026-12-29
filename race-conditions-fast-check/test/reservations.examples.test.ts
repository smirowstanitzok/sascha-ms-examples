// test/reservations.examples.test.ts
import { describe, expect, test } from 'vitest';
import { InMemorySeatStore } from '../src/in-memory-seat-store.js';
import { SeatReservations } from '../src/reservations.js';

describe('example tests without a scheduler', () => {
  test('one after another: the second customer gets "taken"', async () => {
    const service = new SeatReservations(new InMemorySeatStore());
    expect(await service.reserve('A1', 'anna')).toEqual({ ok: true });
    expect(await service.reserve('A1', 'ben')).toEqual({ ok: false, reason: 'taken' });
  });

  test('duplicate cancellation and new reservation at the same time', async () => {
    const store = new InMemorySeatStore([{ seatId: 'A1', holder: 'anna', version: 1 }]);
    const service = new SeatReservations(store);
    const [, , ben] = await Promise.all([
      service.release('A1', 'anna'),
      service.release('A1', 'anna'),
      service.reserve('A1', 'ben'),
    ]);
    if (ben.ok) expect((await store.get('A1'))?.holder).toBe('ben');
  });
});
