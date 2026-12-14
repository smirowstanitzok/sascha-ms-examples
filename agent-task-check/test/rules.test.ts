// test/rules.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTask } from '../src/rules.ts';
import { parseIssueBody } from '../src/parse-issue.ts';
import { goodIssue, vagueIssue } from './fixtures.ts';

test('reads fields from the form body', () => {
  const s = parseIssueBody(goodIssue);
  assert.equal(s.get('Diff budget (changed lines)'), '200');
  assert.match(s.get('Context') ?? '', /genre\.ts/);
});

test('a good task passes the check', () => {
  const r = checkTask(goodIssue);
  assert.equal(r.ok, true);
  assert.equal(r.budget, 200);
  assert.deepEqual(r.offLimits, ['infra/**', 'package-lock.json']);
});

test('a vague task fails and names the reasons', () => {
  const r = checkTask(vagueIssue);
  assert.equal(r.ok, false);
  const messages = r.findings.map((f) => `${f.field}: ${f.message}`).join('\n');
  assert.match(messages, /Context: Field is missing/);
  assert.match(messages, /Goal: Goal is too short/);
  assert.match(messages, /No runnable command/);
  assert.match(messages, /whole number/);
  assert.match(messages, /Unclear word “improve”/);
});

test('"none" for off limits results in an empty list', () => {
  assert.deepEqual(checkTask(vagueIssue).offLimits, []);
});

test('a diff budget that is too large is an error, a medium one only a hint', () => {
  const big = checkTask(goodIssue.replace(/\n200$/, '\n900'));
  assert.equal(big.ok, false);
  const mid = checkTask(goodIssue.replace(/\n200$/, '\n450'));
  assert.equal(mid.ok, true);
  assert.equal(mid.findings[0].level, 'warning');
});
