// src/handler.ts
import type { EventBridgeHandler } from "aws-lambda";
import { processEvent, type RentalStore } from "./process.js";
import type { Rental } from "./rental.js";
import { RentalEventSchema } from "./schemas.js";

// An in-memory store for the example. In a real project this would be DynamoDB.
const rentals = new Map<string, Rental>();
const store: RentalStore = {
  async get(id) {
    return rentals.get(id);
  },
  async put(rental) {
    rentals.set(rental.rentalId, rental);
  },
  async flagBike(bikeId, note) {
    console.log(JSON.stringify({ level: "warn", msg: "Bike blocked", bikeId, note }));
  },
};

export const handler: EventBridgeHandler<string, unknown, string> = async (raw) => {
  // At the system boundary everything is unknown until Zod has checked it.
  const result = RentalEventSchema.safeParse(raw);
  if (!result.success) {
    console.error(JSON.stringify({ level: "error", msg: "Invalid event", issues: result.error.issues }));
    throw new Error("Invalid event");
  }
  return processEvent(result.data, store);
};
