// src/orders.ts
import type { Readable } from 'node:stream';
import chain from 'stream-chain';
import { parser } from 'stream-json';
import { pick } from 'stream-json/filters/pick.js';
import { streamArray } from 'stream-json/streamers/stream-array.js';

export interface Order {
  orderId: string;
  eventId: string;
  tickets: number;
  totalCents: number;
}

// Reads the "orders" array from a JSON export, one element at a time.
// The rest of the export (e.g. "exportedAt") is skipped.
export async function* readOrders(source: Readable): AsyncGenerator<unknown> {
  const pipeline = chain([
    source,
    parser({ streamValues: false }),
    pick({ filter: 'orders' }),
    streamArray(),
  ]);
  for await (const item of pipeline as AsyncIterable<{ key: number; value: unknown }>) {
    yield item.value;
  }
}

export function isOrder(value: unknown): value is Order {
  if (typeof value !== 'object' || value === null) return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.orderId === 'string' &&
    typeof o.eventId === 'string' &&
    Number.isInteger(o.tickets) && (o.tickets as number) > 0 &&
    Number.isInteger(o.totalCents) && (o.totalCents as number) >= 0
  );
}

// Groups any items into batches of a fixed size.
export async function* inBatches<T>(items: AsyncIterable<T>, size: number): AsyncGenerator<T[]> {
  let batch: T[] = [];
  for await (const item of items) {
    batch.push(item);
    if (batch.length === size) {
      yield batch;
      batch = [];
    }
  }
  if (batch.length > 0) yield batch;
}
