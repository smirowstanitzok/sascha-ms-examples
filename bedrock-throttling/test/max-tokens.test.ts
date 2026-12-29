// test/max-tokens.test.ts
import { describe, expect, it } from 'vitest';
import { finalConsumption, initialReservation } from '../src/max-tokens.js';

describe('quota math', () => {
  it('reserves input plus max_tokens at the start', () => {
    expect(initialReservation(2_000, 32_000)).toBe(34_000);
    expect(initialReservation(2_000, 400)).toBe(2_400);
  });

  it('applies the burndown rate to output tokens', () => {
    expect(finalConsumption(2_000, 150, 5)).toBe(2_750);
    expect(finalConsumption(1_000, 100, 5, 200)).toBe(1_700);
  });
});
