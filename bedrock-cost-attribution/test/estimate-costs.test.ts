// test/estimate-costs.test.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_RATES, estimateCosts, parseNdjson } from '../scripts/estimate-costs';

const records = parseNdjson(readFileSync(join(__dirname, 'sample-logs.ndjson'), 'utf8'));

describe('estimateCosts', () => {
  it('groups by team and feature', () => {
    const lines = estimateCosts(records, EXAMPLE_RATES);
    const workshop = lines.find((l) => l.team === 'workshop');
    expect(workshop).toMatchObject({ calls: 2, inputTokens: 2000, outputTokens: 400 });
    // 2,000 × $1/M + 400 × $5/M = 0.002 + 0.002
    expect(workshop?.usd).toBeCloseTo(0.004, 6);
  });

  it('makes calls without metadata visible instead of hiding them', () => {
    const lines = estimateCosts(records, EXAMPLE_RATES);
    const orphan = lines.find((l) => l.team === 'no-team');
    expect(orphan).toMatchObject({ calls: 1, inputTokens: 500, usd: 0 });
  });

  it('sorts the most expensive lines to the top', () => {
    const lines = estimateCosts(records, EXAMPLE_RATES);
    expect(lines[0]?.team).toBe('service');
  });
});
