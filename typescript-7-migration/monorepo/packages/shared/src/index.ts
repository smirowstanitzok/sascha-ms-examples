// packages/shared/src/index.ts
export interface Rental {
  bikeId: string;
  startedAt: Date;
  endedAt: Date;
}

/** Price in cents: 2 euros started per hour, max. 15 euros per day. */
export function priceInCents(rental: Rental): number {
  const hours = Math.ceil((rental.endedAt.getTime() - rental.startedAt.getTime()) / 3_600_000);
  return Math.min(Math.max(hours, 1) * 200, 1500);
}
