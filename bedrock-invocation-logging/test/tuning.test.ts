// test/tuning.test.ts
import { describe, expect, it } from 'vitest';
import { suggestMaxTokens, toRecord } from '../src/tuning.js';

const limits = { recommendation: 800, blurb: 400 };

describe('suggestMaxTokens', () => {
  it('reports not enough data below 200 calls', () => {
    const [s] = suggestMaxTokens([{ feature: 'recommendation', calls: 50, p99: 300 }], [], { recommendation: 800 });
    expect(s.verdict).toBe('not-enough-data');
    expect(s.suggested).toBe(800);
  });

  it('suggests lowering when the p99 is far below the limit', () => {
    const [s] = suggestMaxTokens(
      [{ feature: 'recommendation', calls: 1200, p99: 310 }],
      [{ feature: 'recommendation', calls: 1200, truncated: 0 }],
      { recommendation: 800 },
    );
    expect(s.verdict).toBe('lower');
    expect(s.suggested).toBe(448); // 310 * 1.25 = 387.5 -> next multiple of 64
  });

  it('suggests raising when too many answers are truncated', () => {
    const [, s] = suggestMaxTokens(
      [{ feature: 'blurb', calls: 900, p99: 400 }],
      [{ feature: 'blurb', calls: 900, truncated: 45 }],
      limits,
    );
    expect(s.verdict).toBe('raise');
    expect(s.truncatedPct).toBeCloseTo(5);
    expect(s.suggested).toBe(640); // max(512, 600 -> 640)
  });

  it('leaves a fitting limit alone', () => {
    const [s] = suggestMaxTokens(
      [{ feature: 'recommendation', calls: 500, p99: 560 }],
      [{ feature: 'recommendation', calls: 500, truncated: 2 }],
      { recommendation: 800 },
    );
    expect(s.verdict).toBe('keep');
  });
});

describe('toRecord', () => {
  it('keeps fields and ignores @ptr', () => {
    const record = toRecord([
      { field: 'feature', value: 'recommendation' },
      { field: 'p99', value: '512' },
      { field: '@ptr', value: 'abc' },
    ]);
    expect(record).toEqual({ feature: 'recommendation', p99: '512' });
  });
});
