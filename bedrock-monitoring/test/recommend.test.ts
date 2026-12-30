// test/recommend.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommendMaxTokens, roundUp } from '../src/recommend.js';

test('rounds up to steps of 32', () => {
  assert.equal(roundUp(1), 32);
  assert.equal(roundUp(33), 64);
  assert.equal(roundUp(64), 64);
});

test('suggests a lower limit when answers are short', () => {
  const r = recommendMaxTokens({
    task: 'blurb',
    currentMaxTokens: 4096,
    p99OutputTokens: 410,
    samples: 900,
    truncated: 0,
  });
  assert.equal(r.action, 'lower');
  assert.equal(r.suggestedMaxTokens, 512);
});

test('raises the limit when too many answers are truncated', () => {
  const r = recommendMaxTokens({
    task: 'genre',
    currentMaxTokens: 64,
    p99OutputTokens: 64,
    samples: 200,
    truncated: 10,
  });
  assert.equal(r.action, 'raise');
  assert.equal(r.suggestedMaxTokens, 96);
});

test('keeps the limit when it fits', () => {
  const r = recommendMaxTokens({
    task: 'recommendation',
    currentMaxTokens: 400,
    p99OutputTokens: 310,
    samples: 500,
    truncated: 0,
  });
  assert.equal(r.action, 'keep');
});

test('decides nothing with too little data', () => {
  const r = recommendMaxTokens({
    task: 'genre',
    currentMaxTokens: 64,
    p99OutputTokens: 12,
    samples: 8,
    truncated: 0,
  });
  assert.equal(r.action, 'too-few-samples');
});
