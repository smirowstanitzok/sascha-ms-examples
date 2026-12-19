// src/adapters/http-handler.ts
import { startRental, BikeAlreadyRentedError } from "../application/start-rental.js";
import { InMemoryRentalRepository } from "./in-memory-rental-repository.js";

const repo = new InMemoryRentalRepository();

export async function handler(event: { body?: string }) {
  const input = JSON.parse(event.body ?? "{}") as { bikeId: string; customerId: string };
  try {
    const rental = await startRental(repo, input);
    return { statusCode: 201, body: JSON.stringify(rental) };
  } catch (err) {
    if (err instanceof BikeAlreadyRentedError) {
      return { statusCode: 409, body: JSON.stringify({ message: err.message }) };
    }
    throw err;
  }
}
