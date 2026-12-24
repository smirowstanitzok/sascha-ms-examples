// test/cleanup.test.ts
import { describe, expect, it } from 'vitest';
import type { Stack } from '@aws-sdk/client-cloudformation';
import { selectExpiredStacks } from '../lambda/cleanup';

const now = new Date('2026-12-24T12:00:00Z');
const opts = { now, defaultTtlHours: 8, maxTtlHours: 72 };
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const stack = (name: string, ageH: number, extra: Partial<Stack> = {}): Stack => ({
  StackName: name,
  CreationTime: hoursAgo(ageH),
  StackStatus: 'CREATE_COMPLETE',
  ...extra,
});

describe('selectExpiredStacks', () => {
  it('deletes stacks older than the default TTL', () => {
    const result = selectExpiredStacks([stack('bike-rental-api', 9), stack('fresh', 2)], opts);
    expect(result.map((r) => r.stackName)).toEqual(['bike-rental-api']);
  });

  it('respects the TTL tag but caps it at 72 hours', () => {
    const tagged = (v: string) => ({ Tags: [{ Key: 'sandbox-ttl-hours', Value: v }] });
    const result = selectExpiredStacks(
      [stack('keep-for-a-day', 20, tagged('24')), stack('forever', 100, tagged('9999'))],
      opts,
    );
    expect(result.map((r) => r.stackName)).toEqual(['forever']);
    expect(result[0].ttlHours).toBe(72);
  });

  it('ignores invalid tag values and falls back to the default', () => {
    const result = selectExpiredStacks(
      [stack('typo', 10, { Tags: [{ Key: 'sandbox-ttl-hours', Value: 'eight' }] })],
      opts,
    );
    expect(result[0].ttlHours).toBe(8);
  });

  it('never touches protected, running or nested stacks', () => {
    const result = selectExpiredStacks([
      stack('CDKToolkit', 500),
      stack('SandboxGuard', 500),
      stack('busy', 50, { StackStatus: 'UPDATE_IN_PROGRESS' }),
      stack('gone', 50, { StackStatus: 'DELETE_COMPLETE' }),
      stack('child', 50, { ParentId: 'arn:aws:cloudformation:eu-central-1:111122223333:stack/parent/1' }),
    ], opts);
    expect(result).toEqual([]);
  });

  it('retries stacks whose deletion failed before', () => {
    const result = selectExpiredStacks([stack('stuck', 30, { StackStatus: 'DELETE_FAILED' })], opts);
    expect(result.map((r) => r.stackName)).toEqual(['stuck']);
  });
});
