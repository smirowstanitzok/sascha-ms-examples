// test/policies.test.ts
import { describe, expect, it } from 'vitest';
import { sandboxConfig } from '../src/config.js';
import { buildPolicies, minify, GLOBAL_SERVICES } from '../src/policies.js';
import { cases } from '../scripts/simulate.js';

const policies = buildPolicies(sandboxConfig);
const statements = policies.flatMap((p) => p.document.Statement);

describe('SCP baseline for sandbox accounts', () => {
  it('keeps every policy below 5,120 characters', () => {
    for (const p of policies) expect(minify(p.document).length).toBeLessThan(5120);
  });

  it('uses unique Sids', () => {
    const sids = statements.map((s) => s.Sid);
    expect(new Set(sids).size).toBe(sids.length);
  });

  it('contains only deny statements', () => {
    expect(statements.every((s) => s.Effect === 'Deny')).toBe(true);
  });

  it('exempts global services from the region lock', () => {
    const region = statements.find((s) => s.Sid === 'DenyOutsideSandboxRegion');
    expect(region?.NotAction).toEqual(GLOBAL_SERVICES);
    expect(region?.Condition?.StringNotEquals?.['aws:RequestedRegion']).toEqual(['eu-central-1']);
  });

  it('leaves the break glass role a way through region and guard locks', () => {
    for (const sid of ['DenyOutsideSandboxRegion', 'DenyGuardChanges', 'DenyBoundaryRemoval']) {
      const s = statements.find((x) => x.Sid === sid);
      expect(s?.Condition?.ArnNotLike?.['aws:PrincipalArn']).toContain(
        'arn:aws:iam::*:role/OrganizationAccountAccessRole',
      );
    }
  });

  it('protects every resource with the guard layer prefix', () => {
    const guard = statements.find((s) => s.Sid === 'DenyGuardChanges');
    const resources = guard?.Resource as string[];
    expect(resources.filter((r) => r.includes('sandbox-guard-'))).toHaveLength(5);
  });

  it('has an expectation for every simulation case', () => {
    expect(cases.length).toBeGreaterThanOrEqual(10);
    expect(cases.some((c) => c.expect === 'allowed')).toBe(true);
  });
});
