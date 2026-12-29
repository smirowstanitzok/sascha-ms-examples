// src/seat-store.ts
export type Seat = {
  seatId: string;
  holder?: string;
  version: number;
};

export class ConflictError extends Error {
  constructor(seatId: string) {
    super(`Seat ${seatId} has changed in the meantime`);
    this.name = 'ConflictError';
  }
}

export interface SeatStore {
  get(seatId: string): Promise<Seat | undefined>;
  // Writes without a check: the last writer wins
  put(seat: Seat): Promise<void>;
  // Writes only if the stored version is still expectedVersion
  // (0 means: the item does not exist yet), otherwise ConflictError
  putIfVersion(seat: Seat, expectedVersion: number): Promise<void>;
}
