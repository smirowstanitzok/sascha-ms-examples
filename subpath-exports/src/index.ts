// src/index.ts
import { IsbnError } from './errors.js';
import { isbn10Sum, isbn13CheckDigit } from './internal/checksum.js';

export { IsbnError } from './errors.js';

export function normalizeIsbn(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidIsbn10(input: string): boolean {
  const isbn = normalizeIsbn(input);
  return /^\d{9}[\dX]$/.test(isbn) && isbn10Sum(isbn) % 11 === 0;
}

export function isValidIsbn13(input: string): boolean {
  const isbn = normalizeIsbn(input);
  return /^97[89]\d{10}$/.test(isbn) && isbn13CheckDigit(isbn.slice(0, 12)) === isbn[12];
}

export function toIsbn13(input: string): string {
  const isbn = normalizeIsbn(input);
  if (isValidIsbn13(isbn)) return isbn;
  if (!/^\d{9}[\dX]$/.test(isbn)) throw new IsbnError(input, 'INVALID_FORMAT');
  if (!isValidIsbn10(isbn)) throw new IsbnError(input, 'INVALID_CHECKSUM');
  const first12 = '978' + isbn.slice(0, 9);
  return first12 + isbn13CheckDigit(first12);
}
