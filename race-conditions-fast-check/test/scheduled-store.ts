// test/scheduled-store.ts
import type { Scheduler } from 'fast-check';
import type { Seat, SeatStore } from '../src/seat-store.js';

// Every access waits until the scheduler releases it.
// This way fast-check decides in which order the "database" sees requests.
export function scheduledStore(inner: SeatStore, s: Scheduler): SeatStore {
  const gate = (label: string) => s.schedule(Promise.resolve(), label);
  return {
    async get(seatId: string) {
      await gate(`get ${seatId}`);
      return inner.get(seatId);
    },
    async put(seat: Seat) {
      await gate(`put ${seat.seatId} → ${seat.holder ?? 'free'}`);
      return inner.put(seat);
    },
    async putIfVersion(seat: Seat, expectedVersion: number) {
      await gate(`putIfVersion ${seat.seatId} → ${seat.holder ?? 'free'} (v${expectedVersion})`);
      return inner.putIfVersion(seat, expectedVersion);
    },
  };
}
