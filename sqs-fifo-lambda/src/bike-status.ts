// src/bike-status.ts
import type { BikeEvent, BikeEventType } from './bike-event.ts';
import { InvalidEventError } from './bike-event.ts';

export type BikeState = 'AVAILABLE' | 'RENTED' | 'MAINTENANCE';

export interface BikeStatus {
  bikeId: string;
  state: BikeState;
  lastSeq: number;
  updatedAt: string;
}

// Store interface: DynamoDB in Lambda, a Map in tests
export interface BikeStatusStore {
  get(bikeId: string): Promise<BikeStatus | undefined>;
  // saves only if lastSeq still equals expectedPrevSeq (optimistic locking)
  save(status: BikeStatus, expectedPrevSeq: number): Promise<void>;
}

// Order is off: retrying is worth it, the gap may close
export class SequenceGapError extends Error {
  override name = 'SequenceGapError';
}

const TRANSITIONS: Record<BikeEventType, { from: BikeState; to: BikeState }> = {
  RENTED: { from: 'AVAILABLE', to: 'RENTED' },
  RETURNED: { from: 'RENTED', to: 'AVAILABLE' },
  MAINTENANCE_STARTED: { from: 'AVAILABLE', to: 'MAINTENANCE' },
  MAINTENANCE_DONE: { from: 'MAINTENANCE', to: 'AVAILABLE' },
};

export function nextState(current: BikeState, type: BikeEventType): BikeState {
  const rule = TRANSITIONS[type];
  if (rule.from !== current) {
    throw new InvalidEventError(`${type} is not allowed in state ${current}`);
  }
  return rule.to;
}

export type ApplyResult = 'applied' | 'duplicate';

export async function applyBikeEvent(
  store: BikeStatusStore,
  event: BikeEvent,
): Promise<ApplyResult> {
  const current = await store.get(event.bikeId);
  const lastSeq = current?.lastSeq ?? 0;

  // Already processed (e.g. redelivery after a timeout): skip quietly
  if (event.seq <= lastSeq) {
    return 'duplicate';
  }

  // A number is missing: better to stop than to write a wrong state
  if (event.seq !== lastSeq + 1) {
    throw new SequenceGapError(
      `Bike ${event.bikeId}: expected seq ${lastSeq + 1}, got ${event.seq}`,
    );
  }

  const state = nextState(current?.state ?? 'AVAILABLE', event.type);
  await store.save(
    { bikeId: event.bikeId, state, lastSeq: event.seq, updatedAt: event.at },
    lastSeq,
  );
  return 'applied';
}
