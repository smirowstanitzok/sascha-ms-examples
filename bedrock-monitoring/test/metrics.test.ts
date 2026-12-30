// test/metrics.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTokenMetric } from '../src/metrics.js';

test('flags truncated answers', () => {
  const m = buildTokenMetric('genre', { inputTokens: 300, outputTokens: 64 }, 64, 'max_tokens', 0);
  assert.equal(m.Truncated, 1);
  assert.equal(m.Task, 'genre');
  assert.deepEqual(m._aws.CloudWatchMetrics[0].Dimensions, [['Service', 'Task'], ['Service']]);
});

test('does not count normal answers as truncated', () => {
  const m = buildTokenMetric('blurb', { inputTokens: 900, outputTokens: 180 }, 600, 'end_turn', 0);
  assert.equal(m.Truncated, 0);
  assert.equal(m.OutputTokens, 180);
});
