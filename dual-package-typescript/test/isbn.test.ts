// test/isbn.test.ts
import { describe, expect, it } from 'vitest';
import { IsbnError, isValidIsbn10, isValidIsbn13, normalizeIsbn, toIsbn13 } from '../src/index.js';

describe('isbn-kit', () => {
  it('removes hyphens and spaces', () => {
    expect(normalizeIsbn('3-16 148410-x')).toBe('316148410X');
  });

  it('validates ISBN-10 with X as check digit', () => {
    expect(isValidIsbn10('3-16-148410-X')).toBe(true);
    expect(isValidIsbn10('3-16-148410-1')).toBe(false);
  });

  it('validates ISBN-13', () => {
    expect(isValidIsbn13('978-3-16-148410-0')).toBe(true);
    expect(isValidIsbn13('978-3-16-148410-1')).toBe(false);
  });

  it('converts ISBN-10 to ISBN-13', () => {
    expect(toIsbn13('3-16-148410-X')).toBe('9783161484100');
  });

  it('throws IsbnError for nonsense', () => {
    expect(() => toIsbn13('123')).toThrow(IsbnError);
    expect(() => toIsbn13('123')).toThrow(/Invalid ISBN/);
  });
});
