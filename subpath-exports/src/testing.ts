// src/testing.ts
import { isbn13CheckDigit } from './internal/checksum.js';

/** Valid sample ISBNs for tests in services that use the package. */
export const sampleIsbns: readonly string[] = [
  '9783161484100',
  '9780306406157',
  '9781861972712',
];

/** Turns a number into a formally valid ISBN-13, reproducible for tests. */
export function fakeIsbn13(seed: number): string {
  const body = String(Math.abs(Math.trunc(seed)) % 1_000_000_000).padStart(9, '0');
  const first12 = '978' + body;
  return first12 + isbn13CheckDigit(first12);
}
