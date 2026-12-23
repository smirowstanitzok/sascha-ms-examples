// scripts/wait-until-ready.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitUntilReady } from './wait-until-ready';

function fakeClock() {
  let time = 0;
  return {
    now: () => time,
    sleep: async (ms: number) => {
      time += ms;
    },
  };
}

test('returns once the URL answers with 200', async () => {
  const answers = [503, 503, 200];
  const clock = fakeClock();
  const fetchFn = (async () => new Response('', { status: answers.shift() })) as typeof fetch;

  const attempts = await waitUntilReady({ url: 'https://example.test', fetchFn, ...clock });

  assert.equal(attempts, 3);
});

test('treats network errors as not ready yet', async () => {
  let calls = 0;
  const clock = fakeClock();
  const fetchFn = (async () => {
    calls += 1;
    if (calls === 1) throw new Error('getaddrinfo ENOTFOUND');
    return new Response('', { status: 200 });
  }) as typeof fetch;

  const attempts = await waitUntilReady({ url: 'https://example.test', fetchFn, ...clock });

  assert.equal(attempts, 2);
});

test('fails with a clear message after the timeout', async () => {
  const clock = fakeClock();
  const fetchFn = (async () => new Response('', { status: 403 })) as typeof fetch;

  await assert.rejects(
    waitUntilReady({ url: 'https://example.test', fetchFn, timeoutMs: 20_000, intervalMs: 5_000, ...clock }),
    /not ready after 5 attempts \(last: status 403\)/,
  );
});
