// test/get-book.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler } from '../src/handlers/get-book.ts';
import { formatPrice } from '#domain/book';

test('returns an existing book with price', async () => {
  const res = await handler({ pathParameters: { isbn: '9783000000001' } });
  assert.equal(res.statusCode, 200);
  assert.match(res.body, /24,90 EUR/);
});

test('responds with 404 for an unknown ISBN', async () => {
  const res = await handler({ pathParameters: { isbn: '000' } });
  assert.equal(res.statusCode, 404);
});

test('formatPrice can also be imported directly via #domain', () => {
  assert.equal(formatPrice({ isbn: 'x', title: 'y', priceCents: 1000 }, 'EUR'), '10,00 EUR');
});
