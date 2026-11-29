// src/handlers/validate-booking.ts
export interface BookingRequest {
  bookingId: string;
  bikeType: 'city' | 'ebike' | 'cargo';
  hours: number;
}

export class InvalidBookingError extends Error {
  override name = 'InvalidBookingError';
}

const BIKE_TYPES = new Set(['city', 'ebike', 'cargo']);

export const handler = async (event: BookingRequest): Promise<BookingRequest> => {
  if (!event.bookingId) throw new InvalidBookingError('bookingId is missing');
  if (!BIKE_TYPES.has(event.bikeType)) throw new InvalidBookingError(`unknown bike type: ${event.bikeType}`);
  if (!Number.isInteger(event.hours) || event.hours < 1 || event.hours > 72) {
    throw new InvalidBookingError('hours must be between 1 and 72');
  }
  return event;
};
