// src/legacy/rental-price.ts
// Legacy code: grown over the years, no tests, nobody quite remembers why.
import type { RentalRequest } from '../types';

export function calcPrice(r: RentalRequest): number {
  let p = 0;
  if (r.hours <= 0) throw new Error('invalid hours');
  if (r.bikeType == 'city') {
    p = r.hours * 4;
    if (r.hours > 8) p = 30;
  } else if (r.bikeType == 'ebike') {
    p = r.hours * 7.5;
    if (r.hours >= 6) p = p * 0.9;
  } else {
    p = 15 + r.hours * 6;
  }
  if (r.weekend && r.bikeType != 'cargo') p = p * 1.2;
  if (r.customer == 'member') p = p - 3;
  else if (r.customer == 'student' && !r.weekend) p = p * 0.85;
  if (r.helmet) p += r.hours > 4 ? 5 : 2;
  if (p < 5) p = 5;
  return Math.round(p * 100) / 100;
}
