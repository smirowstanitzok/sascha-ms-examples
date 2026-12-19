// test/pricing.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePriceCents, isBikeType } from '../src/pricing';

const ebike = { baseCents: 200, perHalfHourCents: 250, dailyCapCents: 3500 };

test('every started half hour counts', () => {
  assert.equal(calculatePriceCents(ebike, 31), 700);
});

test('daily cap limits the price', () => {
  assert.equal(calculatePriceCents(ebike, 1440), 3500);
});

test('discount is applied and rounded', () => {
  assert.equal(calculatePriceCents(ebike, 75, 10), 855);
});

test('invalid minutes are rejected', () => {
  assert.throws(() => calculatePriceCents(ebike, 0), /between 1 and 1440/);
});

test('only known bike types are accepted', () => {
  assert.equal(isBikeType('cargo'), true);
  assert.equal(isBikeType('tandem'), false);
});
