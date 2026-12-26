// test/isbn.test.ts
import { test, fc } from '@fast-check/vitest';
import { expect } from 'vitest';
import { normalizeIsbn } from '../src/isbn';

// ISBN-like input: digits, x/X, hyphens and spaces
const isbnLike = fc.string({ unit: fc.constantFrom(...'0123456789xX- '.split('')), maxLength: 20 });

test.prop([isbnLike])('normalizing twice changes nothing more', (input) => {
  const once = normalizeIsbn(input);
  expect(normalizeIsbn(once)).toBe(once);
});

test.prop([isbnLike])('the result contains only digits and X', (input) => {
  expect(normalizeIsbn(input)).toMatch(/^[0-9X]*$/);
});
