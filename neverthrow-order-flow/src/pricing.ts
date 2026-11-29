// src/pricing.ts
import { err, ok, type Result } from 'neverthrow';
import type { CouponInvalid, OutOfStock } from './errors.ts';
import type { Book } from './types.ts';

// Fictional coupons for the example: code -> discount in percent
const COUPONS: Record<string, number> = { LESEN10: 10, HERBST25: 25 };

export function checkStock(book: Book, quantity: number): Result<Book, OutOfStock> {
  if (book.stock < quantity) {
    return err({
      kind: 'OutOfStock',
      isbn: book.isbn,
      requested: quantity,
      available: book.stock,
    });
  }
  return ok(book);
}

export function applyCoupon(
  totalCents: number,
  code: string | undefined,
): Result<number, CouponInvalid> {
  if (code === undefined) return ok(totalCents);
  const percent = COUPONS[code];
  if (percent === undefined) return err({ kind: 'CouponInvalid', code });
  return ok(Math.round((totalCents * (100 - percent)) / 100));
}
