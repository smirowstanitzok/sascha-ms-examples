// src/rental-price.ts
export type BikeType = 'city' | 'ebike';

export interface Rental {
  bikeType: BikeType;
  minutes: number;
  isMember: boolean;
}

const HOURLY_RATE_CENTS = 400;
const DAILY_CAP_CENTS = 2500;
const FREE_MINUTES = 15;
const EBIKE_FACTOR = 1.5;
const MEMBER_DISCOUNT = 0.1;

/** Calculates the rental price in cents for a fictional bike rental shop. */
export function calculatePrice(rental: Rental): number {
  if (!Number.isFinite(rental.minutes) || rental.minutes < 0) {
    throw new RangeError('minutes must be a non-negative number');
  }
  if (rental.minutes <= FREE_MINUTES) {
    return 0;
  }

  const fullDays = Math.floor(rental.minutes / 1440);
  const restMinutes = rental.minutes % 1440;
  const restHours = Math.ceil(restMinutes / 60);
  const restCents = Math.min(restHours * HOURLY_RATE_CENTS, DAILY_CAP_CENTS);

  let cents = fullDays * DAILY_CAP_CENTS + restCents;

  if (rental.bikeType === 'ebike') {
    cents = cents * EBIKE_FACTOR;
  }
  if (rental.isMember) {
    cents = cents * (1 - MEMBER_DISCOUNT);
  }
  return Math.round(cents);
}
