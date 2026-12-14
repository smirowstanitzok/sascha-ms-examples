// test/diff-budget.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDiff, matchesOffLimits } from '../src/diff-budget.ts';

const numstat = ['40\t5\tsrc/search/filters/year.ts', '60\t0\tsrc/search/filters/year.test.ts'].join('\n');

test('a small diff without off-limits paths is fine', () => {
  const r = checkDiff(numstat, 200, ['infra/**']);
  assert.deepEqual(r, { ok: true, changed: 105, violations: [] });
});

test('diff budget exceeded', () => {
  const r = checkDiff(numstat, 100, []);
  assert.equal(r.ok, false);
  assert.match(r.violations[0], /105 of 100/);
});

test('off-limits path and binary file are reported', () => {
  const r = checkDiff(`${numstat}\n3\t1\tinfra/bucket.ts\n-\t-\tdocs/cover.png`, 200, ['infra/**']);
  assert.equal(r.ok, false);
  assert.equal(r.violations.length, 2);
});

test('patterns for folders and single files', () => {
  assert.equal(matchesOffLimits('infra/a/b.ts', 'infra/**'), true);
  assert.equal(matchesOffLimits('infrastructure.md', 'infra/**'), false);
  assert.equal(matchesOffLimits('package-lock.json', 'package-lock.json'), true);
  assert.equal(matchesOffLimits('web/package-lock.json', 'package-lock.json'), false);
});
