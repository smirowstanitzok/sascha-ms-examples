// test/report.test.ts
import { describe, expect, it } from 'vitest';
import { compareWeeks, formatReport, isNotable, parseTagKey } from '../src/report';
import { lastTwoWeeks } from '../src/cost-report';

describe('parseTagKey', () => {
  it('reads the tag value from the Cost Explorer key', () => {
    expect(parseTagKey('service$rental-api')).toBe('rental-api');
  });
  it('marks untagged costs', () => {
    expect(parseTagKey('service$')).toBe('(untagged)');
  });
});

describe('compareWeeks', () => {
  it('sums up days and calculates the change', () => {
    const changes = compareWeeks(
      [{ service: 'rental-api', amount: 10 }, { service: 'rental-api', amount: 10 }],
      [{ service: 'rental-api', amount: 30 }, { service: 'station-sync', amount: 8 }],
    );
    expect(changes[0]).toMatchObject({ service: 'rental-api', previous: 20, current: 30, delta: 10, deltaPercent: 50 });
    expect(changes[1]).toMatchObject({ service: 'station-sync', deltaPercent: null });
  });
});

describe('isNotable', () => {
  it('ignores small amounts even if the percentage is large', () => {
    expect(isNotable({ service: 'x', previous: 1, current: 3, delta: 2, deltaPercent: 200 })).toBe(false);
  });
  it('reports large jumps', () => {
    expect(isNotable({ service: 'x', previous: 20, current: 30, delta: 10, deltaPercent: 50 })).toBe(true);
  });
});

describe('formatReport', () => {
  it('points out costs without a service tag', () => {
    const text = formatReport('bike-rental', compareWeeks([], [{ service: '(untagged)', amount: 4 }]));
    expect(text).toMatch(/not assigned to any service/);
  });
});

describe('lastTwoWeeks', () => {
  it('ends exclusively at today', () => {
    expect(lastTwoWeeks(new Date('2026-12-21T14:00:00Z'))).toEqual({
      start: '2026-12-07',
      middle: '2026-12-14',
      end: '2026-12-21',
    });
  });
});
