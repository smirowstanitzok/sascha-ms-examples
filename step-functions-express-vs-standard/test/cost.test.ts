// test/cost.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { billedMemoryGb, billedSeconds, breakEvenSecondsPerTransition, compare, expressCost, standardCost } from '../src/cost.ts';

test('standard cost matches AWS pricing example 1', () => {
  // 2 task states + start + end = 4 transitions, 100,000 executions
  assert.equal(standardCost({ executionsPerMonth: 100_000, taskStates: 2, avgDurationSeconds: 1 }), 9.9);
});

test('express cost matches AWS pricing example 3', () => {
  assert.equal(expressCost({ executionsPerMonth: 1_000_000, taskStates: 3, avgDurationSeconds: 30 }), 32.25);
});

test('express cost uses tiered GB-hour prices like AWS example 4', () => {
  const cost = expressCost({ executionsPerMonth: 100_000_000, taskStates: 3, avgDurationSeconds: 10, memoryMb: 62.85 });
  assert.ok(Math.abs(cost - 482.97) < 0.05, `got ${cost}`);
});

test('memory is billed in 64 MB chunks', () => {
  assert.equal(billedMemoryGb(50), 0.0625);
  assert.equal(billedMemoryGb(65), 0.125);
});

test('duration is rounded up to 100 ms', () => {
  assert.equal(billedSeconds(0.21), 0.3);
  assert.equal(billedSeconds(0.3), 0.3);
});

test('short API workflow is much cheaper with express', () => {
  const result = compare({ executionsPerMonth: 2_000_000, taskStates: 2, avgDurationSeconds: 0.3 });
  assert.equal(result.cheaper, 'express');
  assert.equal(result.standard, 199.9);
});

test('long waiting workflow is cheaper with standard', () => {
  const result = compare({ executionsPerMonth: 50_000, taskStates: 3, avgDurationSeconds: 240 });
  assert.equal(result.cheaper, 'standard');
});

test('break-even is about 24 seconds per transition at 64 MB', () => {
  assert.ok(Math.abs(breakEvenSecondsPerTransition() - 24) < 0.01);
});
