// src/reservations.ts
// Final version: both writes are bound to the version that was read
import { ConflictError, type SeatStore } from './seat-store.js';

export type ReserveResult = { ok: true } | { ok: false; reason: 'taken' };
export type ReleaseResult = { ok: true } | { ok: false; reason: 'not-holder' };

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
      // Someone was faster. If it was a retry by the same person, all is well.
      const current = await this.store.get(seatId);
      return current?.holder === customer ? { ok: true } : { ok: false, reason: 'taken' };
    }
  }

  async release(seatId: string, customer: string): Promise<ReleaseResult> {
    const seat = await this.store.get(seatId);
    if (seat?.holder !== customer) return { ok: false, reason: 'not-holder' };

    try {
      await this.store.putIfVersion({ seatId, version: seat.version + 1 }, seat.version);
    } catch (error) {
      if (!(error instanceof ConflictError)) throw error;
      // A duplicate call has already released the seat: goal reached.
    }
    return { ok: true };
  }
}
