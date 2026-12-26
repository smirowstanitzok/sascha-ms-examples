// src/fees.ts
export const GRACE_DAYS = 3;
export const FEE_PER_DAY_CENTS = 50;
export const MAX_FEE_CENTS = 2000;

// City library late fee in cents: three days of grace, then 50 cents per day, at most 20 euros
export function lateFeeCents(daysLate: number): number {
  if (!Number.isInteger(daysLate) || daysLate < 0) {
    throw new RangeError('daysLate must be an integer of at least 0');
  }
  const billableDays = Math.max(0, daysLate - GRACE_DAYS);
  return Math.min(billableDays * FEE_PER_DAY_CENTS, MAX_FEE_CENTS);
}
