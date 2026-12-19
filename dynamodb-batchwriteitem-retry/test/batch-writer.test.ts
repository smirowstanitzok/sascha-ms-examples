// test/batch-writer.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BatchWriteCommand, BatchWriteCommandOutput } from '@aws-sdk/lib-dynamodb';
import {
  backoffDelay,
  batchWriteWithRetry,
  type BatchWriteClient,
  type WriteRequest,
} from '../src/batch-writer.ts';

const put = (id: string): WriteRequest => ({ PutRequest: { Item: { orderId: id } } });

// Fake client: plays back prepared answers and records every request
function fakeClient(answers: (BatchWriteCommandOutput | Error)[]) {
  const calls: WriteRequest[][] = [];
  const client: BatchWriteClient = {
    async send(command: BatchWriteCommand) {
      calls.push(command.input.RequestItems?.orders ?? []);
      const answer = answers.shift() ?? { $metadata: {} };
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  return { client, calls };
}

const noSleep = async () => {};

test('resends only the unprocessed items', async () => {
  const { client, calls } = fakeClient([
    { $metadata: {}, UnprocessedItems: { orders: [put('o-2'), put('o-3')] } },
    { $metadata: {}, UnprocessedItems: { orders: [put('o-3')] } },
    { $metadata: {} },
  ]);

  const result = await batchWriteWithRetry(client, 'orders', [put('o-1'), put('o-2'), put('o-3')], { sleep: noSleep });

  assert.equal(result.written, 3);
  assert.equal(result.attempts, 3);
  assert.deepEqual(result.unprocessed, []);
  assert.deepEqual(calls.map((c) => c.length), [3, 2, 1]);
});

test('retries the whole batch after a throttling error', async () => {
  const throttled = Object.assign(new Error('slow down'), { name: 'ProvisionedThroughputExceededException' });
  const { client, calls } = fakeClient([throttled, { $metadata: {} }]);

  const result = await batchWriteWithRetry(client, 'orders', [put('o-1')], { sleep: noSleep });

  assert.equal(result.written, 1);
  assert.equal(calls.length, 2);
});

test('does not retry validation errors', async () => {
  const invalid = Object.assign(new Error('Provided list of item keys contains duplicates'), { name: 'ValidationException' });
  const { client } = fakeClient([invalid]);

  await assert.rejects(
    batchWriteWithRetry(client, 'orders', [put('o-1'), put('o-1')], { sleep: noSleep }),
    { name: 'ValidationException' },
  );
});

test('stops after maxAttempts and returns the rest', async () => {
  const stuck = { $metadata: {}, UnprocessedItems: { orders: [put('o-2')] } };
  const { client } = fakeClient([stuck, stuck, stuck]);

  const result = await batchWriteWithRetry(client, 'orders', [put('o-1'), put('o-2')], { sleep: noSleep, maxAttempts: 3 });

  assert.equal(result.written, 1);
  assert.equal(result.attempts, 3);
  assert.deepEqual(result.unprocessed, [put('o-2')]);
});

test('stops early when the Lambda time budget runs out', async () => {
  const { client, calls } = fakeClient([{ $metadata: {}, UnprocessedItems: { orders: [put('o-1')] } }]);

  const result = await batchWriteWithRetry(client, 'orders', [put('o-1')], {
    sleep: noSleep,
    remainingTimeMs: () => 900,
    reserveMs: 1_000,
  });

  assert.equal(calls.length, 1);
  assert.deepEqual(result.unprocessed, [put('o-1')]);
});

test('rejects more than 25 requests', async () => {
  const { client } = fakeClient([]);
  const many = Array.from({ length: 26 }, (_, i) => put(`o-${i}`));
  await assert.rejects(batchWriteWithRetry(client, 'orders', many), /At most 25/);
});

test('backoff grows exponentially and is capped', () => {
  const max = () => 0.999999;
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7].map((retry) => backoffDelay(retry, 50, 2_000, max)),
    [49, 99, 199, 399, 799, 1599, 1999],
  );
  assert.equal(backoffDelay(3, 50, 2_000, () => 0), 0);
});
