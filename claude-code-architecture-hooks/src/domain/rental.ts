// src/domain/rental.ts
export interface Rental {
  id: string;
  bikeId: string;
  customerId: string;
  startedAt: Date;
  endedAt?: Date;
}

const PRICE_PER_STARTED_HOUR_CENTS = 350;
const DAY_CAP_CENTS = 2000;

// Price in cents: every started hour costs €3.50, at most €20 per day
export function calculatePriceCents(startedAt: Date, endedAt: Date): number {
  const minutes = Math.max(0, (endedAt.getTime() - startedAt.getTime()) / 60_000);
  const hours = Math.max(1, Math.ceil(minutes / 60));
  const fullDays = Math.floor(hours / 24);
  const restHours = hours % 24;
  const restPrice = Math.min(restHours * PRICE_PER_STARTED_HOUR_CENTS, DAY_CAP_CENTS);
  return fullDays * DAY_CAP_CENTS + restPrice;
}
