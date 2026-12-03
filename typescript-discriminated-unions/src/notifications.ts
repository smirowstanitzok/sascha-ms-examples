// src/notifications.ts
import type { ParsedRentalEvent } from "./schemas.js";

export type RentalEventType = ParsedRentalEvent["detail-type"];

// Helper type: the matching event for a value of "detail-type".
type EventOf<T extends RentalEventType> = Extract<ParsedRentalEvent, { "detail-type": T }>;

// A handler map instead of a switch. "satisfies" checks that every event type
// has exactly one entry without losing the precise type of the map.
export const notificationText = {
  RentalStarted: (e: EventOf<"RentalStarted">) => `Enjoy your ride! Bike ${e.detail.bikeId} is unlocked.`,
  RentalEnded: (e: EventOf<"RentalEnded">) => `Thank you! Bike ${e.detail.bikeId} is parked at station ${e.detail.stationId}.`,
  BikeDamaged: (e: EventOf<"BikeDamaged">) => `Damage report for bike ${e.detail.bikeId} received.`,
} satisfies { [K in RentalEventType]: (event: EventOf<K>) => string };

export function textFor<T extends RentalEventType>(event: EventOf<T>): string {
  // The map is complete, so this single cast is safe.
  const render = notificationText[event["detail-type"]] as (event: EventOf<T>) => string;
  return render(event);
}
