// src/bike-event.ts
export const BIKE_EVENT_TYPES = [
  'RENTED',
  'RETURNED',
  'MAINTENANCE_STARTED',
  'MAINTENANCE_DONE',
] as const;

export type BikeEventType = (typeof BIKE_EVENT_TYPES)[number];

export interface BikeEvent {
  eventId: string; // unique per event, used as deduplication ID
  bikeId: string; // becomes the message group ID
  seq: number; // running number per bike, starts at 1
  type: BikeEventType;
  at: string; // ISO timestamp
}

// Errors that retrying cannot fix
export class InvalidEventError extends Error {
  override name = 'InvalidEventError';
}

export function parseBikeEvent(body: string): BikeEvent {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new InvalidEventError('Body is not valid JSON');
  }
  const e = data as Partial<BikeEvent>;
  if (typeof e.eventId !== 'string' || e.eventId.length === 0) {
    throw new InvalidEventError('eventId is missing');
  }
  if (typeof e.bikeId !== 'string' || e.bikeId.length === 0) {
    throw new InvalidEventError('bikeId is missing');
  }
  if (!Number.isInteger(e.seq) || (e.seq as number) < 1) {
    throw new InvalidEventError('seq must be an integer of at least 1');
  }
  if (!BIKE_EVENT_TYPES.includes(e.type as BikeEventType)) {
    throw new InvalidEventError(`Unknown type: ${String(e.type)}`);
  }
  if (typeof e.at !== 'string') {
    throw new InvalidEventError('at is missing');
  }
  return e as BikeEvent;
}
