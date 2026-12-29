// src/in-memory-seat-store.ts
import { ConflictError, type Seat, type SeatStore } from './seat-store.js';

export class InMemorySeatStore implements SeatStore {
  private readonly seats = new Map<string, Seat>();

  constructor(initial: Seat[] = []) {
    for (const seat of initial) this.seats.set(seat.seatId, { ...seat });
  }

  async get(seatId: string): Promise<Seat | undefined> {
    const seat = this.seats.get(seatId);
    return seat ? { ...seat } : undefined;
  }

  async put(seat: Seat): Promise<void> {
    this.seats.set(seat.seatId, { ...seat });
  }

  async putIfVersion(seat: Seat, expectedVersion: number): Promise<void> {
    const currentVersion = this.seats.get(seat.seatId)?.version ?? 0;
    if (currentVersion !== expectedVersion) throw new ConflictError(seat.seatId);
    this.seats.set(seat.seatId, { ...seat });
  }
}
