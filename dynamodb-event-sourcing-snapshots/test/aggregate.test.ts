// test/aggregate.test.ts
import { describe, expect, it } from 'vitest';
import { replay, type BikeEvent } from '../src/domain/bike.js';
import type { StoredEvent } from '../src/event-store.js';
import type { Snapshot } from '../src/snapshot-store.js';
import { loadBike, shouldSnapshot, STATE_SCHEMA, type AggregatePorts } from '../src/aggregate.js';

// 251 events: register, then 125 rentals with a return each
function history(): StoredEvent[] {
  const events: BikeEvent[] = [{ type: 'BikeRegistered', data: { model: 'Cargo bike' } }];
  for (let i = 1; i <= 125; i++) {
    events.push({ type: 'BikeRented', data: { customerId: `c-${i}` } });
    events.push({ type: 'BikeReturned', data: { customerId: `c-${i}`, minutes: 30 } });
  }
  return events.map((e, i) => ({
    ...e,
    streamId: 'bike#7',
    version: i + 1,
    occurredAt: '2026-12-01T10:00:00.000Z',
    schemaVersion: 1,
  }));
}

// In-memory ports instead of DynamoDB – also counts the events read
function fakePorts(events: StoredEvent[], snapshot?: Snapshot) {
  const stats = { eventsRead: 0 };
  const ports: AggregatePorts = {
    getSnapshot: async () => snapshot,
    loadEvents: async (_id, after) => {
      const result = events.filter((e) => e.version > after);
      stats.eventsRead += result.length;
      return result;
    },
  };
  return { ports, stats };
}

function snapshotAt(events: StoredEvent[], version: number, stateSchema = STATE_SCHEMA): Snapshot {
  return {
    streamId: 'bike#7',
    version,
    stateSchema,
    state: replay(events.slice(0, version)),
    takenAt: '2026-12-01T10:00:00.000Z',
  };
}

describe('loadBike with snapshots', () => {
  const events = history();

  it('builds the same state as a full replay', async () => {
    const full = await loadBike(fakePorts(events).ports, 'bike#7');
    const fast = await loadBike(fakePorts(events, snapshotAt(events, 200)).ports, 'bike#7');
    expect(fast.state).toEqual(full.state);
    expect(fast.version).toBe(251);
  });

  it('only reads the events after the snapshot', async () => {
    const { ports, stats } = fakePorts(events, snapshotAt(events, 200));
    const loaded = await loadBike(ports, 'bike#7');
    expect(stats.eventsRead).toBe(51);
    expect(loaded.snapshotVersion).toBe(200);
  });

  it('ignores a snapshot with an old state schema', async () => {
    const { ports, stats } = fakePorts(events, snapshotAt(events, 200, STATE_SCHEMA - 1));
    const loaded = await loadBike(ports, 'bike#7');
    expect(stats.eventsRead).toBe(251);
    expect(loaded.snapshotVersion).toBe(0);
  });

  it('keeps the right version when nothing happened after the snapshot', async () => {
    const loaded = await loadBike(fakePorts(events, snapshotAt(events, 251)).ports, 'bike#7');
    expect(loaded.replayed).toBe(0);
    expect(loaded.version).toBe(251);
  });
});

describe('shouldSnapshot', () => {
  it('takes a snapshot every 100 events', () => {
    expect(shouldSnapshot(99, 0)).toBe(false);
    expect(shouldSnapshot(100, 0)).toBe(true);
    expect(shouldSnapshot(250, 200)).toBe(false);
    expect(shouldSnapshot(300, 200)).toBe(true);
  });
});
