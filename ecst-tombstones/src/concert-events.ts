// src/concert-events.ts
// Event contracts: "ConcertUpdated" carries the full state, "ConcertDeleted" only ID and version.
export const EVENT_SOURCE = 'ticketshop.catalog';
export const UPDATED = 'ConcertUpdated';
export const DELETED = 'ConcertDeleted';

export type ConcertStatus = 'ON_SALE' | 'SOLD_OUT' | 'CANCELLED';

export interface ConcertState {
  concertId: string;
  version: number;
  title: string;
  startsAt: string;
  venue: string;
  priceCents: number;
  status: ConcertStatus;
}

export interface ConcertDeleted {
  concertId: string;
  version: number; // last known version + 1
  deletedAt: string; // ISO 8601
}

const STATUSES: ConcertStatus[] = ['ON_SALE', 'SOLD_OUT', 'CANCELLED'];

function fields(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null) throw new Error('Event detail is not an object');
  return input as Record<string, unknown>;
}

function text(d: Record<string, unknown>, key: string): string {
  const v = d[key];
  if (typeof v !== 'string' || v.length === 0) throw new Error(`Field ${key} is missing`);
  return v;
}

function whole(d: Record<string, unknown>, key: string): number {
  const v = d[key];
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
    throw new Error(`Field ${key} must be a non-negative integer`);
  }
  return v;
}

export function parseConcertState(input: unknown): ConcertState {
  const d = fields(input);
  const status = text(d, 'status') as ConcertStatus;
  if (!STATUSES.includes(status)) throw new Error(`Unknown status ${status}`);
  return {
    concertId: text(d, 'concertId'),
    version: whole(d, 'version'),
    title: text(d, 'title'),
    startsAt: text(d, 'startsAt'),
    venue: text(d, 'venue'),
    priceCents: whole(d, 'priceCents'),
    status,
  };
}

export function parseConcertDeleted(input: unknown): ConcertDeleted {
  const d = fields(input);
  const deletedAt = text(d, 'deletedAt');
  if (Number.isNaN(Date.parse(deletedAt))) throw new Error('Field deletedAt is not a date');
  // Deliberately only these three fields: no personal or business data in the deletion event.
  return { concertId: text(d, 'concertId'), version: whole(d, 'version'), deletedAt };
}
