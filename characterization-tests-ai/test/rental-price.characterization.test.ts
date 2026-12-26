// test/rental-price.characterization.test.ts
import { describe, expect, it } from 'vitest';
import { calcPrice as legacyCalcPrice } from '../src/legacy/rental-price';
import { calcPrice } from '../src/rental-price';
import type { RentalRequest } from '../src/types';
import { combinations } from './combinations';
import { record } from './record';

// Boundary values from the conditions in the code: 0, 4, 6 and 8 hours plus neighbors.
// "tandem" is not part of the type, but can still arrive at runtime via JSON.
const inputs = combinations({
  bikeType: ['city', 'ebike', 'cargo', 'tandem'],
  hours: [-1, 0, 0.5, 1, 4, 4.5, 5, 6, 8, 8.5, 24],
  customer: ['guest', 'member', 'student'],
  weekend: [false, true],
  helmet: [undefined, false, true],
}) as RentalRequest[];

describe('calcPrice', () => {
  it('legacy code: behavior is pinned down in the golden master', async () => {
    await expect(record(inputs, legacyCalcPrice)).toMatchFileSnapshot('./__golden__/rental-price.txt');
  });

  it('refactoring: returns the same as the legacy code for every input', () => {
    expect(record(inputs, calcPrice)).toBe(record(inputs, legacyCalcPrice));
  });
});
