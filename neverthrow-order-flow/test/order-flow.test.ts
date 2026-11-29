// test/order-flow.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOrder, type Deps } from '../src/order-flow.ts';
import type { Book, BookRepository, Order } from '../src/types.ts';

const BOOK: Book = { isbn: '9783000000001', title: 'Serverless for Beginners', priceCents: 2990, stock: 3 };

function fakeRepo(options: { failOnRead?: boolean } = {}) {
  const saved: Order[] = [];
  const repo: BookRepository = {
    async findByIsbn(isbn) {
      if (options.failOnRead) throw new Error('Connection lost');
      return isbn === BOOK.isbn ? BOOK : undefined;
    },
    async saveOrder(order) {
      saved.push(order);
    },
  };
  return { repo, saved };
}

const deps = (repo: BookRepository): Deps => ({ repo, newId: () => 'order-1' });
const body = (data: object) => JSON.stringify(data);

test('creates an order with a coupon', async () => {
  const { repo, saved } = fakeRepo();
  const result = await placeOrder(deps(repo), body({ isbn: BOOK.isbn, quantity: 2, couponCode: 'LESEN10' }));

  assert.ok(result.isOk());
  assert.equal(result.value.totalCents, 5382);
  assert.equal(saved.length, 1);
});

test('reports invalid input without asking the database', async () => {
  const { repo, saved } = fakeRepo({ failOnRead: true });
  const result = await placeOrder(deps(repo), body({ isbn: '123', quantity: 0 }));

  assert.ok(result.isErr());
  assert.equal(result.error.kind, 'ValidationFailed');
  assert.equal(saved.length, 0);
});

test('stops when stock is too low and saves nothing', async () => {
  const { repo, saved } = fakeRepo();
  const result = await placeOrder(deps(repo), body({ isbn: BOOK.isbn, quantity: 5 }));

  assert.ok(result.isErr());
  assert.deepEqual(result.error, { kind: 'OutOfStock', isbn: BOOK.isbn, requested: 5, available: 3 });
  assert.equal(saved.length, 0);
});

test('turns a database exception into an Err', async () => {
  const { repo } = fakeRepo({ failOnRead: true });
  const result = await placeOrder(deps(repo), body({ isbn: BOOK.isbn, quantity: 1 }));

  assert.ok(result.isErr());
  assert.equal(result.error.kind, 'DatabaseUnavailable');
});

test('rejects unknown coupons', async () => {
  const { repo } = fakeRepo();
  const result = await placeOrder(deps(repo), body({ isbn: BOOK.isbn, quantity: 1, couponCode: 'GRATIS' }));

  assert.ok(result.isErr());
  assert.deepEqual(result.error, { kind: 'CouponInvalid', code: 'GRATIS' });
});
