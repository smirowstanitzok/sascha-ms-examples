// test/pagination.test.ts
import { test, fc } from '@fast-check/vitest';
import { describe, expect } from 'vitest';
import { decodeCursor, encodeCursor, InvalidCursorError, splitIntoPages } from '../src/pagination';

// Keys as they come from DynamoDB, with arbitrary Unicode characters
const pageKey = fc.record({
  pk: fc.string({ unit: 'grapheme' }),
  sk: fc.oneof(fc.string({ unit: 'grapheme' }), fc.integer()),
});

describe('Cursor', () => {
  test.prop([pageKey])('decodeCursor(encodeCursor(x)) returns x', (key) => {
    expect(decodeCursor(encodeCursor(key))).toEqual(key);
  });

  test.prop([pageKey])('cursor contains only URL-safe characters', (key) => {
    expect(encodeCursor(key)).toMatch(/^[A-Za-z0-9_-]*$/);
  });

  test.prop([fc.string()])('arbitrary input never causes an unexpected error', (input) => {
    try {
      const key = decodeCursor(input);
      expect(typeof key).toBe('object');
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidCursorError);
    }
  });
});

describe('splitIntoPages', () => {
  test.prop([fc.array(fc.integer()), fc.integer({ min: 1, max: 50 })])(
    'pages joined together give back the list',
    (items, pageSize) => {
      expect(splitIntoPages(items, pageSize).flat()).toEqual(items);
    },
  );

  test.prop([fc.array(fc.integer()), fc.integer({ min: 1, max: 50 })])(
    'no page is empty or larger than pageSize',
    (items, pageSize) => {
      for (const page of splitIntoPages(items, pageSize)) {
        expect(page.length).toBeGreaterThan(0);
        expect(page.length).toBeLessThanOrEqual(pageSize);
      }
    },
  );
});
