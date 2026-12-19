// src/adapters/in-memory-rental-repository.ts
import type { RentalRepository } from "../domain/ports.js";
import type { Rental } from "../domain/rental.js";

export class InMemoryRentalRepository implements RentalRepository {
  private readonly rentals = new Map<string, Rental>();

  async save(rental: Rental): Promise<void> {
    this.rentals.set(rental.id, rental);
  }

  async findOpenByBike(bikeId: string): Promise<Rental | undefined> {
    return [...this.rentals.values()].find((r) => r.bikeId === bikeId && !r.endedAt);
  }
}
