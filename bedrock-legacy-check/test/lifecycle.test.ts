// test/lifecycle.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classify, formatReport, foundationModelIdFromArn, needsAttention } from '../src/lifecycle.ts';
import { lookupModel, type BedrockApi } from '../src/lookup.ts';

const now = new Date('2026-12-10T08:00:00Z');
const sonnet45 = 'anthropic.claude-sonnet-4-5-20250929-v1:0';

test('extracts the model ID from an ARN', () => {
  const arn = `arn:aws:bedrock:eu-central-1::foundation-model/${sonnet45}`;
  assert.equal(foundationModelIdFromArn(arn), sonnet45);
});

test('active model is ok', () => {
  const f = classify({ usedId: 'x', status: 'ACTIVE' }, now);
  assert.equal(f.severity, 'ok');
});

test('legacy model with distant EOL is a warning', () => {
  const f = classify(
    { usedId: sonnet45, status: 'LEGACY', endOfLifeTime: new Date('2027-04-08T00:00:00Z') },
    now,
  );
  assert.equal(f.severity, 'warn');
  assert.equal(f.daysToEol, 119);
});

test('legacy model shortly before EOL is critical', () => {
  const f = classify(
    { usedId: 'opus', status: 'LEGACY', endOfLifeTime: new Date('2027-01-08T00:00:00Z') },
    now,
  );
  assert.equal(f.severity, 'critical');
  assert.match(f.reason, /EOL in 29 days/);
});

test('extended access is mentioned', () => {
  const f = classify(
    {
      usedId: 'm',
      status: 'LEGACY',
      publicExtendedAccessTime: new Date('2026-12-01T00:00:00Z'),
      endOfLifeTime: new Date('2027-06-01T00:00:00Z'),
    },
    now,
  );
  assert.match(f.reason, /extended access/);
});

test('report sorts critical findings first', () => {
  const findings = [
    classify({ usedId: 'a-active', status: 'ACTIVE' }, now),
    classify({ usedId: 'z-gone', status: 'UNKNOWN' }, now),
  ];
  assert.equal(needsAttention(findings), true);
  const lines = formatReport(findings, now).split('\n');
  assert.match(lines[2], /^\[CRITICAL\] z-gone/);
});

test('lookup resolves an inference profile to its foundation model', async () => {
  const api: BedrockApi = {
    async getLifecycle(id) {
      if (id !== sonnet45) throw new Error('ValidationException');
      return { status: 'LEGACY', endOfLifeTime: new Date('2027-04-08T00:00:00Z') };
    },
    async getProfileModelArns(id) {
      assert.equal(id, `eu.${sonnet45}`);
      return [`arn:aws:bedrock:eu-central-1::foundation-model/${sonnet45}`];
    },
  };
  const info = await lookupModel(api, `eu.${sonnet45}`);
  assert.equal(info.status, 'LEGACY');
  assert.equal(info.foundationModelId, sonnet45);
});

test('lookup returns UNKNOWN if nothing matches', async () => {
  const api: BedrockApi = {
    async getLifecycle() {
      throw new Error('ResourceNotFoundException');
    },
    async getProfileModelArns() {
      throw new Error('ResourceNotFoundException');
    },
  };
  const info = await lookupModel(api, 'old.model-v1:0');
  assert.equal(info.status, 'UNKNOWN');
});
