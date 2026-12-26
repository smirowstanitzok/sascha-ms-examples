// src/handler.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handler, quoteCents } from './handler.ts';

test('charges every started hour', () => {
  assert.equal(quoteCents(61), 700);
});

test('caps the price per day', () => {
  assert.equal(quoteCents(60 * 10), 2000);
  assert.equal(quoteCents(60 * 26), 2700);
});

test('handler reports the architecture', async () => {
  const res = await handler({ queryStringParameters: { minutes: '30' } } as never);
  assert.ok(typeof res === 'object' && res.statusCode === 200);
  const body = JSON.parse(String(res.body));
  assert.equal(body.priceCents, 350);
  assert.equal(body.arch, process.arch);
});

test('rejects invalid minutes', async () => {
  const res = await handler({ queryStringParameters: { minutes: 'abc' } } as never);
  assert.ok(typeof res === 'object' && res.statusCode === 400);
});
