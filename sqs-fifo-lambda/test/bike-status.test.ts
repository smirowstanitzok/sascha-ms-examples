// test/bike-status.test.ts
import { describe, expect, it } from 'vitest';
import { InvalidEventError, type BikeEvent } from '../src/bike-event.ts';
import {
  applyBikeEvent,
  SequenceGapError,
  type BikeStatus,
  type BikeStatusStore,
} from '../src/bike-status.ts';

function memoryStore(): BikeStatusStore & { data: Map<string, BikeStatus> } {
  const data = new Map<string, BikeStatus>();
  return {
    data,
    async get(bikeId) {
      return data.get(bikeId);
    },
    async save(status, expectedPrevSeq) {
      const prev = data.get(status.bikeId)?.lastSeq ?? 0;
      if (prev !== expectedPrevSeq) throw new Error('ConditionalCheckFailed');
      data.set(status.bikeId, status);
    },
  };
}

const ev = (seq: number, type: BikeEvent['type']): BikeEvent => ({
  eventId: `e${seq}`,
  bikeId: 'rad-017',
  seq,
  type,
  at: '2026-11-30T10:00:00Z',
});

describe('applyBikeEvent', () => {
  it('applies events in order', async () => {
    const store = memoryStore();
    await applyBikeEvent(store, ev(1, 'RENTED'));
    await applyBikeEvent(store, ev(2, 'RETURNED'));
    expect(store.data.get('rad-017')).toMatchObject({ state: 'AVAILABLE', lastSeq: 2 });
  });

  it('skips duplicates', async () => {
    const store = memoryStore();
    await applyBikeEvent(store, ev(1, 'RENTED'));
    expect(await applyBikeEvent(store, ev(1, 'RENTED'))).toBe('duplicate');
  });

  it('reports a gap in the sequence', async () => {
    const store = memoryStore();
    await applyBikeEvent(store, ev(1, 'RENTED'));
    await expect(applyBikeEvent(store, ev(3, 'RENTED'))).rejects.toThrow(SequenceGapError);
  });

  it('rejects invalid state transitions', async () => {
    const store = memoryStore();
    await expect(applyBikeEvent(store, ev(1, 'RETURNED'))).rejects.toThrow(InvalidEventError);
  });
});
