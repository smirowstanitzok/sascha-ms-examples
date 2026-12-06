// packages/shared/src/types.ts
export interface Bike {
  bikeId: string;
  model: string;
  station: string;
  available: boolean;
}

export interface RentalRequest {
  bikeId: string;
  customerId: string;
  hours: number;
}

export interface Rental extends RentalRequest {
  rentalId: string;
  createdAt: string;
}
