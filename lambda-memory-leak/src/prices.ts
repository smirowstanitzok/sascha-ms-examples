// src/prices.ts
export interface SeatPrice {
  row: number;
  seat: number;
  priceCents: number;
}

export interface PriceQuote {
  showId: string;
  category: string;
  currency: 'EUR';
  seats: SeatPrice[];
  createdAt: string;
}

const BASE_PRICE_CENTS: Record<string, number> = {
  parkett: 4900,
  rang: 3500,
  standard: 2900,
};

// Calculates the price for every seat in a category (front rows cost more)
export function quote(showId: string, category: string): PriceQuote {
  const base = BASE_PRICE_CENTS[category] ?? BASE_PRICE_CENTS.standard;
  const seats: SeatPrice[] = [];
  for (let row = 1; row <= 5; row++) {
    for (let seat = 1; seat <= 10; seat++) {
      seats.push({ row, seat, priceCents: base + (6 - row) * 300 });
    }
  }
  return { showId, category, currency: 'EUR', seats, createdAt: new Date().toISOString() };
}
