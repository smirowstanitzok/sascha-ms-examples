// src/reservations-naive.ts
// First version: reads, checks and then writes without a condition (check-then-act)
import type { SeatStore } from './seat-store.js';

export type ReserveResult = { ok: true } | { ok: false; reason: 'taken' };
export type ReleaseResult = { ok: true } | { ok: false; reason: 'not-holder' };

export class SeatReservations {
  constructor(private readonly store: SeatStore) {}

  async reserve(seatId: string, customer: string): Promise<ReserveResult> {
    const seat = (await this.store.get(seatId)) ?? { seatId, version: 0 };
    if (seat.holder === customer) return { ok: true };
    if (seat.holder) return { ok: false, reason: 'taken' };

    await this.store.put({ seatId, holder: customer, version: seat.version + 1 });
    return { ok: true };
  }

  async release(seatId: string, customer: string): Promise<ReleaseResult> {
    const seat = await this.store.get(seatId);
    if (seat?.holder !== customer) return { ok: false, reason: 'not-holder' };

    await this.store.put({ seatId, version: seat.version + 1 });
    return { ok: true };
  }
}
