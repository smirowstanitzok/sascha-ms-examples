// src/summarize.ts
import type { Readable } from 'node:stream';
import { inBatches, isOrder, readOrders, type Order } from './orders.ts';

export interface EventTotals {
  tickets: number;
  revenueCents: number;
}

export interface ImportSummary {
  orders: number;
  invalid: number;
  batches: number;
  events: Record<string, EventTotals>;
}

export interface SummarizeOptions {
  batchSize?: number;
  // Called once per batch, e.g. to write to DynamoDB.
  // The pipeline only reads on once the promise has resolved (backpressure).
  onBatch?: (orders: Order[]) => Promise<void>;
}

export async function summarizeOrders(
  source: Readable,
  { batchSize = 25, onBatch }: SummarizeOptions = {},
): Promise<ImportSummary> {
  const summary: ImportSummary = { orders: 0, invalid: 0, batches: 0, events: {} };

  for await (const batch of inBatches(readOrders(source), batchSize)) {
    const valid: Order[] = [];
    for (const item of batch) {
      if (!isOrder(item)) {
        summary.invalid++;
        continue;
      }
      valid.push(item);
      const totals = (summary.events[item.eventId] ??= { tickets: 0, revenueCents: 0 });
      totals.tickets += item.tickets;
      totals.revenueCents += item.totalCents;
    }
    summary.orders += valid.length;
    summary.batches++;
    if (onBatch && valid.length > 0) await onBatch(valid);
  }
  return summary;
}
