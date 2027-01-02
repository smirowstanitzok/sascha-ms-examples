// src/domain/fees.ts
// Pure domain logic: no AWS SDK, no network, no environment variables.
export type MediaType = "book" | "dvd" | "boardgame";

const FEE_PER_DAY_CENTS: Record<MediaType, number> = {
  book: 20,
  dvd: 50,
  boardgame: 50,
};

const MAX_FEE_CENTS = 1000;

export function lateFeeInCents(media: MediaType, daysOverdue: number): number {
  if (!Number.isInteger(daysOverdue) || daysOverdue < 0) {
    throw new Error("daysOverdue must be a non-negative integer");
  }
  return Math.min(daysOverdue * FEE_PER_DAY_CENTS[media], MAX_FEE_CENTS);
}

export function isMediaType(value: unknown): value is MediaType {
  return value === "book" || value === "dvd" || value === "boardgame";
}
