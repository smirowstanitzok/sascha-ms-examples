// test/vector.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cosine, shorten, topK } from '../src/vector.js';

test('cosine similarity', () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.throws(() => cosine([1, 2], [1, 2, 3]), /Dimensions/);
});

test('shortened vector has length 1 again', () => {
  const v = shorten([0.6, 0.8, 0.5, 0.5], 2);
  assert.equal(v.length, 2);
  assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
});

test('topK sorts and filters by minimum score', () => {
  const items = [
    { vector: [1, 0], item: 'exact' },
    { vector: [0.7, 0.7], item: 'half' },
    { vector: [0, 1], item: 'not at all' },
  ];
  const hits = topK([1, 0], items, 5, 0.3);
  assert.deepEqual(hits.map((h) => h.item), ['exact', 'half']);
});
