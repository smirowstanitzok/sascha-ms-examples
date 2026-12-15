// test/summarize.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { summarizeOrders } from '../src/summarize.ts';
import type { Order } from '../src/orders.ts';

// Delivers the text in small chunks, like a network stream
function chunked(text: string, size = 7): Readable {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  return Readable.from(parts);
}

const exportJson = JSON.stringify({
  exportedAt: '2026-12-01T06:00:00Z',
  meta: { orders: 'not the field we want' },
  orders: [
    { orderId: 'o-1', eventId: 'ev-1', tickets: 2, totalCents: 5800 },
    { orderId: 'o-2', eventId: 'ev-2', tickets: 1, totalCents: 2900 },
    { orderId: 'o-3', eventId: 'ev-1', tickets: 0, totalCents: 0 },
    { orderId: 'o-4', eventId: 'ev-1', tickets: 1, totalCents: 2900, seats: ['R1-P4'] },
  ],
});

test('sums valid orders per event', async () => {
  const summary = await summarizeOrders(chunked(exportJson));
  assert.equal(summary.orders, 3);
  assert.equal(summary.invalid, 1);
  assert.deepEqual(summary.events['ev-1'], { tickets: 3, revenueCents: 8700 });
  assert.deepEqual(summary.events['ev-2'], { tickets: 1, revenueCents: 2900 });
});

test('delivers batches of the requested size', async () => {
  const sizes: number[] = [];
  const summary = await summarizeOrders(chunked(exportJson), {
    batchSize: 2,
    onBatch: async (orders: Order[]) => {
      sizes.push(orders.length);
    },
  });
  assert.equal(summary.batches, 2);
  assert.deepEqual(sizes, [2, 1]); // all valid in the first batch, one invalid in the second
});

test('handles an empty array', async () => {
  const summary = await summarizeOrders(chunked('{"orders":[]}'));
  assert.deepEqual(summary, { orders: 0, invalid: 0, batches: 0, events: {} });
});

test('rejects broken JSON with an error', async () => {
  await assert.rejects(summarizeOrders(chunked('{"orders":[{"orderId":"o-1",')));
});
