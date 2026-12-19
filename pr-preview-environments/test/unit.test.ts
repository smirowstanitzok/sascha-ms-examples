// test/unit.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageForPullRequest, checkNames } from '../scripts/stage-name.ts';
import { selectStaleStacks } from '../scripts/find-stale-previews.ts';
import { parseKurs } from '../src/handler.ts';

test('stage name from PR number', () => {
  assert.equal(stageForPullRequest(123), 'pr-123');
  assert.throws(() => stageForPullRequest(0), /Invalid PR number/);
});

test('names stay within the AWS limits', () => {
  const checks = checkNames('kursbuch-api', 'pr-99999', 'eu-central-1', ['listKurse', 'createKurs']);
  assert.ok(checks.every((c) => c.ok));
});

test('branch name as stage breaks the role limit', () => {
  const stage = 'feature-kursbuchung-mit-warteliste-und-mail';
  const role = checkNames('kursbuch-api', stage, 'eu-central-1', [])[1];
  assert.equal(role.ok, false);
});

test('stale previews are found', () => {
  const now = new Date('2026-12-19T08:00:00Z');
  const stacks = [
    { stackName: 'kursbuch-api-pr-1', prNumber: 1, createdAt: new Date('2026-12-18T08:00:00Z') },
    { stackName: 'kursbuch-api-pr-2', prNumber: 2, createdAt: new Date('2026-12-18T08:00:00Z') },
    { stackName: 'kursbuch-api-pr-3', prNumber: 3, createdAt: new Date('2026-12-10T08:00:00Z') },
  ];
  const stale = selectStaleStacks(stacks, new Set([1, 3]), now, 72);
  assert.deepEqual(stale.map((s) => s.prNumber), [2, 3]);
});

test('course input is validated', () => {
  assert.deepEqual(parseKurs('{"titel":" Yoga ","plaetze":12}'), { titel: 'Yoga', plaetze: 12 });
  assert.equal(parseKurs('{"titel":"Yoga","plaetze":0}'), 'plaetze must be an integer of 1 or more');
  assert.equal(parseKurs('broken'), 'Body is not valid JSON');
});
