// src/aggregate.ts
// Load a bike: snapshot first, then only the events after it
import { initialState, replay, type BikeState } from './domain/bike.js';
import type { StoredEvent } from './event-store.js';
import type { Snapshot } from './snapshot-store.js';

// Raise this number as soon as the shape of BikeState changes incompatibly
export const STATE_SCHEMA = 1;
// Write a new snapshot after this many events
export const SNAPSHOT_EVERY = 100;

export interface AggregatePorts {
  getSnapshot(streamId: string): Promise<Snapshot | undefined>;
  loadEvents(streamId: string, afterVersion: number): Promise<StoredEvent[]>;
}

export type LoadedBike = {
  state: BikeState;
  version: number; // last version in the event store = expectedVersion for the next append
  snapshotVersion: number; // 0 = loaded without a snapshot
  replayed: number; // number of events read from the event store
};

export async function loadBike(ports: AggregatePorts, streamId: string): Promise<LoadedBike> {
  const snapshot = await ports.getSnapshot(streamId);
  // A snapshot with an old state shape is worthless: ignore it and replay everything
  const usable = snapshot?.stateSchema === STATE_SCHEMA ? snapshot : undefined;
  const from = usable?.version ?? 0;

  const events = await ports.loadEvents(streamId, from);
  const state = replay(events, usable?.state ?? initialState);

  return {
    state,
    version: events.at(-1)?.version ?? from,
    snapshotVersion: from,
    replayed: events.length,
  };
}

export function shouldSnapshot(newVersion: number, snapshotVersion: number, every = SNAPSHOT_EVERY): boolean {
  return newVersion - snapshotVersion >= every;
}
