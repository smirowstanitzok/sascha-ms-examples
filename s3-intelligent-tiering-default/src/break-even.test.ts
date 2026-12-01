// src/break-even.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate } from './break-even.ts';

test('photo archive with mostly cold objects saves money', () => {
  const result = estimate(2_000_000, 400, { frequent: 0.2, infrequent: 0.5, archiveInstant: 0.3 });
  assert.equal(result.monitoringUsd, 5);
  assert.ok(result.savingUsd > 0);
});

test('hot objects only cost the monitoring fee on top', () => {
  const result = estimate(1_000_000, 1024, { frequent: 1, infrequent: 0, archiveInstant: 0 });
  assert.equal(result.savingUsd, -2.5);
});

test('small objects below 128 KB are neither monitored nor tiered', () => {
  const result = estimate(10_000_000, 4, { frequent: 0, infrequent: 0, archiveInstant: 1 });
  assert.equal(result.monitoringUsd, 0);
  assert.equal(result.savingUsd, 0);
});

test('shares that do not add up to 1 are rejected', () => {
  assert.throws(() => estimate(1, 200, { frequent: 0.5, infrequent: 0.2, archiveInstant: 0.2 }), /add up to 1/);
});
