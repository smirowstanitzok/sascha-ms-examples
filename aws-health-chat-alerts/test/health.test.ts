// test/health.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dedupeKey, priorityOf, toChatText, type HealthEvent } from '../src/health';

const sample = (): HealthEvent => JSON.parse(readFileSync('events/lambda-lifecycle.json', 'utf8'));

test('planned lifecycle event is classified as plan', () => {
  assert.equal(priorityOf(sample().detail), 'plan');
});

test('open issue is urgent, closed issue is only info', () => {
  const e = sample();
  e.detail.eventTypeCategory = 'issue';
  e.detail.actionability = undefined;
  e.detail.statusCode = 'open';
  assert.equal(priorityOf(e.detail), 'urgent');
  e.detail.statusCode = 'closed';
  assert.equal(priorityOf(e.detail), 'info');
});

test('dedupe key combines account and communication ID', () => {
  assert.equal(dedupeKey(sample()), '111122223333#example-communication-1');
});

test('chat text lists service, region and affected function', () => {
  const text = toChatText(sample());
  assert.match(text, /Action planned: LAMBDA/);
  assert.match(text, /Region eu-central-1/);
  assert.match(text, /function:bookshop-orders/);
});

test('long entity lists are shortened', () => {
  const e = sample();
  e.detail.affectedEntities = Array.from({ length: 8 }, (_, i) => ({ entityValue: `fn-${i}` }));
  assert.match(toChatText(e), /fn-4 and 3 more/);
});
