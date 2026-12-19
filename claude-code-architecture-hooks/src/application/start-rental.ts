// src/application/start-rental.ts
import type { RentalRepository } from "../domain/ports.js";
import type { Rental } from "../domain/rental.js";

export class BikeAlreadyRentedError extends Error {}

export async function startRental(
  repo: RentalRepository,
  input: { bikeId: string; customerId: string },
  now: () => Date = () => new Date(),
): Promise<Rental> {
  const open = await repo.findOpenByBike(input.bikeId);
  if (open) {
    throw new BikeAlreadyRentedError(`Bike ${input.bikeId} is already rented`);
  }
  const rental: Rental = {
    id: crypto.randomUUID(),
    bikeId: input.bikeId,
    customerId: input.customerId,
    startedAt: now(),
  };
  await repo.save(rental);
  return rental;
}
