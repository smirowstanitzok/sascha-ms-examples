// scripts/review-gate.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, parseReview, toMarkdown } from './review-gate.ts';

const sample = JSON.stringify({
  verdict: 'block',
  summary: 'The return endpoint trusts the client-side price.',
  findings: [
    { severity: 'critical', file: 'src/returns.ts', line: 42, title: 'Price is taken from the request body' },
    { severity: 'minor', file: 'src/returns.ts', title: 'Variable name is unclear' },
  ],
});

test('empty output counts as a skipped run', () => {
  assert.equal(parseReview(''), null);
  assert.equal(parseReview('{}'), null);
  assert.equal(parseReview(undefined), null);
});

test('valid result is parsed and counted', () => {
  const review = parseReview(sample);
  assert.ok(review);
  const decision = decide(review, 'enforce');
  assert.deepEqual(decision.counts, { critical: 1, major: 0, minor: 1 });
  assert.equal(decision.ok, false);
});

test('warn mode reports but does not fail', () => {
  const decision = decide(parseReview(sample), 'warn');
  assert.equal(decision.ok, true);
  assert.match(decision.reason, /warn mode/);
});

test('a skipped run fails only in enforce mode', () => {
  assert.equal(decide(null, 'enforce').ok, false);
  assert.equal(decide(null, 'warn').ok, true);
});

test('minor findings with verdict pass are fine', () => {
  const review = parseReview(JSON.stringify({
    verdict: 'pass',
    summary: 'Looks good.',
    findings: [{ severity: 'minor', file: 'README.md', title: 'Typo' }],
  }));
  assert.equal(decide(review, 'enforce').ok, true);
});

test('unknown severity is rejected', () => {
  const broken = JSON.stringify({
    verdict: 'pass',
    summary: 'x',
    findings: [{ severity: 'blocker', file: 'a.ts', title: 'y' }],
  });
  assert.throws(() => parseReview(broken), /unknown severity/);
});

test('invalid JSON is rejected', () => {
  assert.throws(() => parseReview('{verdict:'), /not valid JSON/);
});

test('markdown lists findings with file and line', () => {
  const review = parseReview(sample);
  const markdown = toMarkdown(review, decide(review, 'enforce'));
  assert.match(markdown, /src\/returns\.ts:42/);
  assert.match(markdown, /Critical: 1/);
});
