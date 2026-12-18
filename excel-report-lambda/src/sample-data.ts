// src/sample-data.ts
import type { Rental } from './report-layout.ts';

const STATIONS = ['Central Station', 'Market Square', 'University', 'Harbour', 'City Park'];
const TYPES: Rental['bikeType'][] = ['City bike', 'E-bike', 'Cargo bike'];
const PRICE_PER_MINUTE: Record<Rental['bikeType'], number> = {
  'City bike': 0.1,
  'E-bike': 0.25,
  'Cargo bike': 0.3,
};

/** Deterministic test data for one month, no randomness. */
export function* sampleRentals(count: number, year = 2026, month = 11): Generator<Rental> {
  for (let i = 0; i < count; i++) {
    const bikeType = TYPES[i % TYPES.length];
    const minutes = 5 + ((i * 37) % 180);
    yield {
      rentalId: `R-${String(i + 1).padStart(7, '0')}`,
      station: STATIONS[(i * 7) % STATIONS.length],
      bikeType,
      startedAt: new Date(Date.UTC(year, month, 1 + (i % 28), 6 + (i % 14), (i * 13) % 60)),
      minutes,
      priceEur: Math.round(minutes * PRICE_PER_MINUTE[bikeType] * 100) / 100,
      damageReported: i % 97 === 0,
    };
  }
}
