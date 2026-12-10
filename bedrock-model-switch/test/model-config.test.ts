// test/model-config.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bucketOf, parseModelConfig, pickModel } from '../src/model-config.js';

const SONNET = 'eu.anthropic.claude-sonnet-4-5-20250929-v1:0';
const HAIKU = 'eu.anthropic.claude-haiku-4-5-20251001-v1:0';

test('accepts a valid configuration', () => {
  const config = parseModelConfig({ stable: SONNET, candidate: HAIKU, candidatePercent: 10 });
  assert.equal(config.candidatePercent, 10);
});

test('rejects a typo in the model ID', () => {
  assert.throws(() => parseModelConfig({ stable: 'eu.anthropic.claude-sonet-4-5' }), /Invalid model ID/);
});

test('rejects a percentage above 100', () => {
  assert.throws(
    () => parseModelConfig({ stable: SONNET, candidate: HAIKU, candidatePercent: 150 }),
    /integer from 0 to 100/,
  );
});

test('rejects a share without a candidate', () => {
  assert.throws(() => parseModelConfig({ stable: SONNET, candidatePercent: 5 }), /"candidate" is missing/);
});

test('the same key always lands on the same model', () => {
  const config = parseModelConfig({ stable: SONNET, candidate: HAIKU, candidatePercent: 50 });
  const first = pickModel(config, 'customer-4711');
  for (let i = 0; i < 20; i++) {
    assert.deepEqual(pickModel(config, 'customer-4711'), first);
  }
});

test('candidate share is close to the target', () => {
  const config = parseModelConfig({ stable: SONNET, candidate: HAIKU, candidatePercent: 10 });
  let candidates = 0;
  for (let i = 0; i < 10_000; i++) {
    if (pickModel(config, `customer-${i}`).variant === 'candidate') candidates++;
  }
  assert.ok(candidates > 850 && candidates < 1150, `Share was ${candidates / 100} %`);
});

test('buckets are always between 0 and 99', () => {
  for (let i = 0; i < 1_000; i++) {
    const bucket = bucketOf(`k${i}`);
    assert.ok(bucket >= 0 && bucket < 100);
  }
});
