// src/pricing.ts
export type BikeType = 'city' | 'ebike' | 'cargo';

export interface Tariff {
  baseCents: number;
  perHalfHourCents: number;
  dailyCapCents: number;
}

export type TariffTable = Record<BikeType, Tariff>;

export function isBikeType(value: string | undefined): value is BikeType {
  return value === 'city' || value === 'ebike' || value === 'cargo';
}

export function calculatePriceCents(tariff: Tariff, minutes: number, discountPercent = 0): number {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    throw new RangeError('minutes must be an integer between 1 and 1440');
  }
  // Every started half hour counts, the daily cap limits the price
  const halfHours = Math.ceil(minutes / 30);
  const raw = Math.min(tariff.baseCents + halfHours * tariff.perHalfHourCents, tariff.dailyCapCents);
  return Math.round((raw * (100 - discountPercent)) / 100);
}
