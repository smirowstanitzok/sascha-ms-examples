// src/domain/ports.ts
import type { Rental } from "./rental.js";

export interface RentalRepository {
  save(rental: Rental): Promise<void>;
  findOpenByBike(bikeId: string): Promise<Rental | undefined>;
}
