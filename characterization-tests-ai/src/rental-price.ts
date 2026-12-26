// src/rental-price.ts
// Refactored version: same results, but readable and testable piece by piece.
import type { BikeType, RentalRequest } from './types';

const MINIMUM_PRICE = 5;
const WEEKEND_SURCHARGE = 1.2;
const MEMBER_DISCOUNT = 3;
const STUDENT_FACTOR = 0.85;

function basePrice(bikeType: BikeType, hours: number): number {
  switch (bikeType) {
    case 'city':
      return hours > 8 ? 30 : hours * 4;
    case 'ebike': {
      const price = hours * 7.5;
      return hours >= 6 ? price * 0.9 : price;
    }
    case 'cargo':
    default:
      // Legacy behavior: unknown types cost the same as a cargo bike (finding #1, clarify with the business).
      return 15 + hours * 6;
  }
}

function withWeekendSurcharge(price: number, r: RentalRequest): number {
  return r.weekend && r.bikeType !== 'cargo' ? price * WEEKEND_SURCHARGE : price;
}

function withCustomerDiscount(price: number, r: RentalRequest): number {
  if (r.customer === 'member') return price - MEMBER_DISCOUNT;
  if (r.customer === 'student' && !r.weekend) return price * STUDENT_FACTOR;
  return price;
}

function helmetFee(r: RentalRequest): number {
  if (!r.helmet) return 0;
  return r.hours > 4 ? 5 : 2;
}

export function calcPrice(r: RentalRequest): number {
  if (r.hours <= 0) throw new Error('invalid hours');
  const price = withCustomerDiscount(withWeekendSurcharge(basePrice(r.bikeType, r.hours), r), r) + helmetFee(r);
  return Math.round(Math.max(price, MINIMUM_PRICE) * 100) / 100;
}
