// test/tenant-credentials.test.ts
import { AssumeRoleCommand, STSClient } from '@aws-sdk/client-sts';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearCredentialCache, credentialsForTenant } from '../src/tenant-credentials';

const ROLE = 'arn:aws:iam::123456789012:role/TenantDataRole';
const sts = mockClient(STSClient);

const fakeCredentials = (minutes: number) => ({
  Credentials: {
    AccessKeyId: 'AKIAEXAMPLE',
    SecretAccessKey: 'secret',
    SessionToken: 'token',
    Expiration: new Date(Date.now() + minutes * 60_000),
  },
});

describe('credentialsForTenant', () => {
  beforeEach(() => {
    sts.reset();
    clearCredentialCache();
  });

  it('passes the tenant ID as a session tag', async () => {
    sts.on(AssumeRoleCommand).resolves(fakeCredentials(15));
    await credentialsForTenant('tsv-nord', ROLE);
    const input = sts.commandCalls(AssumeRoleCommand)[0].args[0].input;
    expect(input.Tags).toEqual([{ Key: 'tenantId', Value: 'tsv-nord' }]);
    expect(input.DurationSeconds).toBe(900);
  });

  it('uses the cache while enough lifetime remains', async () => {
    sts.on(AssumeRoleCommand).resolves(fakeCredentials(15));
    await credentialsForTenant('tsv-nord', ROLE);
    await credentialsForTenant('tsv-nord', ROLE);
    expect(sts.commandCalls(AssumeRoleCommand)).toHaveLength(1);
  });

  it('fetches new credentials when less than six minutes remain', async () => {
    sts.on(AssumeRoleCommand).resolves(fakeCredentials(5));
    await credentialsForTenant('tsv-nord', ROLE);
    await credentialsForTenant('tsv-nord', ROLE);
    expect(sts.commandCalls(AssumeRoleCommand)).toHaveLength(2);
  });

  it('keeps a separate cache entry per tenant', async () => {
    sts.on(AssumeRoleCommand).resolves(fakeCredentials(15));
    await credentialsForTenant('tsv-nord', ROLE);
    await credentialsForTenant('sc-sued', ROLE);
    expect(sts.commandCalls(AssumeRoleCommand)).toHaveLength(2);
  });
});
