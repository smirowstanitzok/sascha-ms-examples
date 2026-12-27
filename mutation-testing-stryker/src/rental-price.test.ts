// src/rental-price.test.ts
import { describe, expect, it } from 'vitest';
import { calculatePrice, type Rental } from './rental-price';

const city = (minutes: number, isMember = false): Rental => ({ bikeType: 'city', minutes, isMember });
const ebike = (minutes: number, isMember = false): Rental => ({ bikeType: 'ebike', minutes, isMember });

describe('calculatePrice', () => {
  it('charges 4 euros per started hour', () => {
    expect(calculatePrice(city(120))).toBe(800);
    expect(calculatePrice(city(121))).toBe(1200);
  });

  describe('free minutes', () => {
    it('is free up to and including 15 minutes', () => {
      expect(calculatePrice(city(0))).toBe(0);
      expect(calculatePrice(city(15))).toBe(0);
    });

    it('charges a full hour from minute 16', () => {
      expect(calculatePrice(city(16))).toBe(400);
    });
  });

  describe('daily cap', () => {
    it('caps a single day at 25 euros', () => {
      expect(calculatePrice(city(600))).toBe(2500);
    });

    it('charges each full day plus the started hours', () => {
      // 1 day + 80 minutes = 25 euros + 2 hours at 4 euros
      expect(calculatePrice(city(1440 + 80))).toBe(3300);
    });
  });

  describe('surcharges and discounts', () => {
    it('adds 50 percent for e-bikes', () => {
      expect(calculatePrice(ebike(60))).toBe(600);
    });

    it('gives members 10 percent off', () => {
      expect(calculatePrice(city(60, true))).toBe(360);
    });

    it('applies both for a member on an e-bike', () => {
      expect(calculatePrice(ebike(60, true))).toBe(540);
    });
  });

  it('rejects negative or invalid minutes with a clear message', () => {
    expect(() => calculatePrice(city(-1))).toThrow(/non-negative/);
    expect(() => calculatePrice(city(Number.NaN))).toThrow(RangeError);
  });
});
