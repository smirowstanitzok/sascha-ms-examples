// test/memory.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { BoundedCache } from '../src/cache.js';
import { handler } from '../src/handler.js';

const gc = (globalThis as { gc?: () => void }).gc;

function heapBytes(): number {
  gc?.();
  return process.memoryUsage().heapUsed;
}

test('cache removes the oldest entry above the limit', () => {
  const cache = new BoundedCache<number>(2, 60_000);
  cache.set('a', 1);
  cache.set('b', 2);
  cache.get('a'); // a was used recently, so b is now the oldest entry
  cache.set('c', 3);
  assert.equal(cache.size, 2);
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 1);
});

test('cache forgets entries after the expiry time', () => {
  let now = 0;
  const cache = new BoundedCache<string>(10, 1_000, () => now);
  cache.set('show-1:parkett', 'quote');
  now = 999;
  assert.equal(cache.get('show-1:parkett'), 'quote');
  now = 2_500;
  assert.equal(cache.get('show-1:parkett'), undefined);
  assert.equal(cache.size, 0);
});

test('heap stays flat with 20,000 different sessions', { skip: gc ? false : 'needs --expose-gc' }, async () => {
  const call = (i: number) =>
    handler({
      pathParameters: { showId: `show-${i % 20}` },
      queryStringParameters: { category: 'parkett' },
      headers: { 'x-session-id': `session-${i}` },
    } as unknown as APIGatewayProxyEventV2);

  for (let i = 0; i < 1_000; i++) await call(i);
  const before = heapBytes();
  for (let i = 1_000; i < 21_000; i++) await call(i);
  const growthMb = (heapBytes() - before) / 1024 / 1024;

  // Generous limit: a leak like in handler-leaky.ts grows by far more
  assert.ok(growthMb < 5, `heap grew by ${growthMb.toFixed(1)} MB`);
});
