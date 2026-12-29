// src/reservations-half-fixed.ts
// Second version: reserve writes with a condition, release does not yet
import { ConflictError, type SeatStore } from './seat-store.js';
import type { ReleaseResult, ReserveResult } from './reservations-naive.js';

export class SeatReservations {
  constructor(private readonly store: SeatStore) {}

  async reserve(seatId: string, customer: string): Promise<ReserveResult> {
    const seat = (await this.store.get(seatId)) ?? { seatId, version: 0 };
    if (seat.holder === customer) return { ok: true };
    if (seat.holder) return { ok: false, reason: 'taken' };

    try {
      await this.store.putIfVersion(
        { seatId, holder: customer, version: seat.version + 1 },
        seat.version,
      );
      return { ok: true };
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      const current = await this.store.get(seatId);
      return current?.holder === customer ? { ok: true } : { ok: false, reason: 'taken' };
    }
  }

  async release(seatId: string, customer: string): Promise<ReleaseResult> {
    const seat = await this.store.get(seatId);
    if (seat?.holder !== customer) return { ok: false, reason: 'not-holder' };

    await this.store.put({ seatId, version: seat.version + 1 });
    return { ok: true };
  }
}
