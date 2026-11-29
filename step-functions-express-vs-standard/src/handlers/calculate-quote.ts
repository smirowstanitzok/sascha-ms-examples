// src/handlers/calculate-quote.ts
import type { BookingRequest } from './validate-booking.ts';

const HOURLY_RATE_CENTS: Record<BookingRequest['bikeType'], number> = {
  city: 300,
  ebike: 650,
  cargo: 900,
};

export interface Quote extends BookingRequest {
  priceCents: number;
  validUntil: string;
}

export const handler = async (event: BookingRequest): Promise<Quote> => {
  // From 8 hours on, the day rate applies: 8 hours are the maximum per day
  const fullDays = Math.floor(event.hours / 24);
  const restHours = Math.min(event.hours % 24, 8);
  const billableHours = fullDays * 8 + restHours;
  return {
    ...event,
    priceCents: billableHours * HOURLY_RATE_CENTS[event.bikeType],
    validUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  };
};
