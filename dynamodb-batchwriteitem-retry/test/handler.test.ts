// test/handler.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Context, SQSEvent, SQSRecord } from 'aws-lambda';
import type { BatchWriteCommand, BatchWriteCommandOutput } from '@aws-sdk/lib-dynamodb';
import { createHandler } from '../src/handler.ts';
import type { BatchWriteClient } from '../src/batch-writer.ts';

const context = { getRemainingTimeInMillis: () => 60_000 } as Context;

function sqsEvent(bodies: Record<string, unknown>[]): SQSEvent {
  return {
    Records: bodies.map((body, i) => ({ messageId: `m-${i}`, body: JSON.stringify(body) }) as SQSRecord),
  };
}

const order = (orderId: string, updatedAt = '2026-12-01T06:00:00Z') => ({
  orderId, eventId: 'ev-12', tickets: 2, totalCents: 5800, updatedAt,
});

function recordingClient(answer: (items: any[]) => BatchWriteCommandOutput) {
  const batches: any[][] = [];
  const client: BatchWriteClient = {
    async send(command: BatchWriteCommand) {
      const items = command.input.RequestItems?.orders ?? [];
      batches.push(items);
      return answer(items);
    },
  };
  return { client, batches };
}

test('splits 60 orders into batches of 25, 25 and 10', async () => {
  const { client, batches } = recordingClient(() => ({ $metadata: {} }));
  const handler = createHandler(client, 'orders');

  const bodies = Array.from({ length: 60 }, (_, i) => order(`o-${i}`));
  const result = await handler(sqsEvent(bodies), context);

  assert.deepEqual(batches.map((b) => b.length), [25, 25, 10]);
  assert.deepEqual(result.batchItemFailures, []);
});

test('keeps only the newest state for a duplicate orderId', async () => {
  const { client, batches } = recordingClient(() => ({ $metadata: {} }));
  const handler = createHandler(client, 'orders');

  await handler(sqsEvent([
    { ...order('o-1', '2026-12-01T06:05:00Z'), tickets: 3 },
    { ...order('o-1', '2026-12-01T06:00:00Z'), tickets: 1 },
  ]), context);

  assert.equal(batches[0].length, 1);
  assert.equal(batches[0][0].PutRequest.Item.tickets, 3);
});

test('reports invalid and still unprocessed messages as failures', async () => {
  // o-2 never gets written – e.g. a permanently hot partition
  const { client } = recordingClient((items) => ({
    $metadata: {},
    UnprocessedItems: { orders: items.filter((i) => i.PutRequest.Item.orderId === 'o-2') },
  }));
  const handler = createHandler(client, 'orders');
  const event = sqsEvent([order('o-1'), order('o-2'), { orderId: 'broken' }, order('o-2', '2026-12-02T08:00:00Z')]);

  const result = await handler(event, { getRemainingTimeInMillis: () => 1_500 } as Context);

  assert.deepEqual(
    result.batchItemFailures.map((f) => f.itemIdentifier).sort(),
    ['m-1', 'm-2', 'm-3'],
  );
});
