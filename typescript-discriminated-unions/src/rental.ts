// src/rental.ts
// The state of a rental as a discriminated union: every status has
// exactly the fields that make sense in that status.
export type Rental =
  | { status: "active"; rentalId: string; bikeId: string; startedAt: string }
  | {
      status: "ended";
      rentalId: string;
      bikeId: string;
      startedAt: string;
      endedAt: string;
      priceCents: number;
    };

const BASE_FEE_CENTS = 100; // 1.00 EUR per rental
const PER_MINUTE_CENTS = 10; // 0.10 EUR per started minute

export function priceFor(startedAt: string, endedAt: string): number {
  const ms = Date.parse(endedAt) - Date.parse(startedAt);
  if (!Number.isFinite(ms) || ms < 0) {
    throw new Error(`Invalid time range: ${startedAt} to ${endedAt}`);
  }
  const minutes = Math.ceil(ms / 60_000);
  return BASE_FEE_CENTS + minutes * PER_MINUTE_CENTS;
}

export function endRental(rental: Rental, endedAt: string): Rental {
  if (rental.status === "ended") {
    // Here TypeScript knows endedAt and priceCents because status === "ended".
    throw new Error(`Rental ${rental.rentalId} already ended at ${rental.endedAt}`);
  }
  // From here on, rental is guaranteed to be "active".
  return {
    status: "ended",
    rentalId: rental.rentalId,
    bikeId: rental.bikeId,
    startedAt: rental.startedAt,
    endedAt,
    priceCents: priceFor(rental.startedAt, endedAt),
  };
}

export function describe(rental: Rental): string {
  switch (rental.status) {
    case "active":
      return `Bike ${rental.bikeId} has been out since ${rental.startedAt}`;
    case "ended":
      return `Bike ${rental.bikeId} returned, price EUR ${(rental.priceCents / 100).toFixed(2)}`;
  }
}
