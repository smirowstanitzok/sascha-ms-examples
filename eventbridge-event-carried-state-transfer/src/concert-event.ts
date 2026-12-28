// src/concert-event.ts
// Contract for the "ConcertUpdated" event: it carries the full state of a concert.
export const EVENT_SOURCE = 'ticketshop.catalog';
export const DETAIL_TYPE = 'ConcertUpdated';

export type ConcertStatus = 'ON_SALE' | 'SOLD_OUT' | 'CANCELLED';

export interface ConcertState {
  concertId: string;
  version: number; // increases with every change in the catalog
  title: string;
  startsAt: string; // ISO 8601
  venue: string;
  priceCents: number;
  status: ConcertStatus;
}

const STATUSES: ConcertStatus[] = ['ON_SALE', 'SOLD_OUT', 'CANCELLED'];

// Checks an unknown payload and returns a typed state or throws an error.
export function parseConcertState(input: unknown): ConcertState {
  if (typeof input !== 'object' || input === null) {
    throw new Error('Event detail is not an object');
  }
  const d = input as Record<string, unknown>;
  const text = (key: string): string => {
    const v = d[key];
    if (typeof v !== 'string' || v.length === 0) throw new Error(`Field ${key} is missing`);
    return v;
  };
  const whole = (key: string): number => {
    const v = d[key];
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) {
      throw new Error(`Field ${key} must be a non-negative integer`);
    }
    return v;
  };
  const status = text('status') as ConcertStatus;
  if (!STATUSES.includes(status)) throw new Error(`Unknown status ${status}`);
  if (Number.isNaN(Date.parse(text('startsAt')))) throw new Error('Field startsAt is not a date');

  return {
    concertId: text('concertId'),
    version: whole('version'),
    title: text('title'),
    startsAt: text('startsAt'),
    venue: text('venue'),
    priceCents: whole('priceCents'),
    status,
  };
}
