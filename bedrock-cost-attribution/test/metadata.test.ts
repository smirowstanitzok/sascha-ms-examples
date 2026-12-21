// test/metadata.test.ts
import { describe, expect, it } from 'vitest';
import { buildRequestMetadata } from '../src/metadata';

const base = { feature: 'customer-chat', team: 'service', environment: 'dev', model: 'claude-haiku-4-5' } as const;

describe('buildRequestMetadata', () => {
  it('keeps required fields and drops empty ones', () => {
    expect(buildRequestMetadata({ ...base })).toEqual({
      team: 'service',
      feature: 'customer-chat',
      environment: 'dev',
      model: 'claude-haiku-4-5',
    });
  });

  it('includes the pseudonymous customer number', () => {
    expect(buildRequestMetadata({ ...base, userRef: 'k-1042' }).user_ref).toBe('k-1042');
  });

  it('rejects email addresses', () => {
    expect(() => buildRequestMetadata({ ...base, userRef: 'anna@example.com' })).toThrow(/Invalid character/);
  });

  it('rejects values that are too long', () => {
    expect(() => buildRequestMetadata({ ...base, traceId: 'x'.repeat(257) })).toThrow(/too long/);
  });
});
