// test/fees.test.ts
import { test, fc } from '@fast-check/vitest';
import { describe, expect, it } from 'vitest';
import { GRACE_DAYS, lateFeeCents, MAX_FEE_CENTS } from '../src/fees';

describe('lateFeeCents', () => {
  // Examples stay: they document the business rule
  it('calculates known cases', () => {
    expect(lateFeeCents(0)).toBe(0);
    expect(lateFeeCents(4)).toBe(50);
    expect(lateFeeCents(10)).toBe(350);
    expect(lateFeeCents(365)).toBe(2000);
  });

  const days = fc.integer({ min: 0, max: 10_000 });

  test.prop([days])('is always between 0 and the maximum', (d) => {
    const fee = lateFeeCents(d);
    expect(fee).toBeGreaterThanOrEqual(0);
    expect(fee).toBeLessThanOrEqual(MAX_FEE_CENTS);
  });

  test.prop([days])('one more day never costs less', (d) => {
    expect(lateFeeCents(d + 1)).toBeGreaterThanOrEqual(lateFeeCents(d));
  });

  // Oracle: slow, but simple enough to verify at a glance
  function lateFeeByCounting(daysLate: number): number {
    let fee = 0;
    for (let day = 1; day <= daysLate; day++) {
      if (day > GRACE_DAYS && fee < MAX_FEE_CENTS) fee += 50;
    }
    return fee;
  }

  test.prop([fc.integer({ min: 0, max: 500 })])('matches the simple counting approach', (d) => {
    expect(lateFeeCents(d)).toBe(lateFeeByCounting(d));
  });

  test.prop([fc.integer({ min: 0, max: GRACE_DAYS })])('is free during the grace period', (d) => {
    expect(lateFeeCents(d)).toBe(0);
  });
});
