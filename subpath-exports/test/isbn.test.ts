// test/isbn.test.ts
import { describe, expect, it } from 'vitest';
import { IsbnError, isValidIsbn13, toIsbn13 } from '../src/index.js';
import { isIsbnError } from '../src/errors.js';
import { fakeIsbn13, sampleIsbns } from '../src/testing.js';

describe('isbn-kit', () => {
  it('converts ISBN-10 to ISBN-13', () => {
    expect(toIsbn13('3-16-148410-X')).toBe('9783161484100');
  });

  it('throws IsbnError with a code for a wrong check digit', () => {
    try {
      toIsbn13('3-16-148410-1');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(IsbnError);
      expect(isIsbnError(err) && err.code).toBe('INVALID_CHECKSUM');
    }
  });

  it('only returns valid test ISBNs', () => {
    for (const isbn of [...sampleIsbns, fakeIsbn13(1), fakeIsbn13(987654)]) {
      expect(isValidIsbn13(isbn)).toBe(true);
    }
  });
});
