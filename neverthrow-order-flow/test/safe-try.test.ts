// test/safe-try.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOrderLinear } from '../examples/safe-try.ts';
import type { Book, BookRepository } from '../src/types.ts';

const BOOK: Book = { isbn: '9783000000001', title: 'Serverless for Beginners', priceCents: 2990, stock: 3 };
const repo: BookRepository = {
  async findByIsbn(isbn) {
    return isbn === BOOK.isbn ? BOOK : undefined;
  },
  async saveOrder() {},
};

test('safeTry variant returns the same result', async () => {
  const deps = { repo, newId: () => 'order-1' };
  const okResult = await placeOrderLinear(deps, JSON.stringify({ isbn: BOOK.isbn, quantity: 2, couponCode: 'LESEN10' }));
  assert.ok(okResult.isOk());
  assert.equal(okResult.value.totalCents, 5382);

  const notFound = await placeOrderLinear(deps, JSON.stringify({ isbn: '9783000000002', quantity: 1 }));
  assert.ok(notFound.isErr());
  assert.equal(notFound.error.kind, 'BookNotFound');
});
