// src/process.ts
import { assertNever } from "./assert-never.js";
import type { ParsedRentalEvent } from "./schemas.js";
import { endRental, type Rental } from "./rental.js";

export interface RentalStore {
  get(rentalId: string): Promise<Rental | undefined>;
  put(rental: Rental): Promise<void>;
  flagBike(bikeId: string, note: string): Promise<void>;
}

export async function processEvent(event: ParsedRentalEvent, store: RentalStore): Promise<string> {
  switch (event["detail-type"]) {
    case "RentalStarted": {
      // TypeScript knows: event.detail has startedAt and stationId.
      const { rentalId, bikeId, startedAt } = event.detail;
      await store.put({ status: "active", rentalId, bikeId, startedAt });
      return `started: ${rentalId}`;
    }
    case "RentalEnded": {
      const current = await store.get(event.detail.rentalId);
      if (!current) {
        throw new Error(`Unknown rental: ${event.detail.rentalId}`);
      }
      const ended = endRental(current, event.detail.endedAt);
      await store.put(ended);
      return `ended: ${ended.rentalId}`;
    }
    case "BikeDamaged":
      await store.flagBike(event.detail.bikeId, event.detail.description);
      return `damage reported: ${event.detail.bikeId}`;
    default:
      // If a fourth event type is added, the compiler reports an error right here.
      return assertNever(event, "Unknown event type");
  }
}
