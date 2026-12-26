// src/types.ts
export type BikeType = 'city' | 'ebike' | 'cargo';
export type CustomerType = 'guest' | 'member' | 'student';

export interface RentalRequest {
  bikeType: BikeType;
  hours: number;
  customer: CustomerType;
  weekend: boolean;
  helmet?: boolean;
}
