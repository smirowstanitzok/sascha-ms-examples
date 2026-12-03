// test/types.test-d.ts
// This file is only checked by the compiler (npm run typecheck), never executed.
import type { Rental } from "../src/rental.js";

// An active rental must not have a price: impossible states do not compile.
const impossible: Rental = {
  status: "active",
  rentalId: "R-3",
  bikeId: "BIKE-2",
  startedAt: "2026-12-03T08:00:00Z",
  // @ts-expect-error priceCents only exists in status "ended"
  priceCents: 120,
};

function onlyActive(r: Rental) {
  // @ts-expect-error endedAt is not accessible without checking the status
  return r.endedAt;
}

export { impossible, onlyActive };
