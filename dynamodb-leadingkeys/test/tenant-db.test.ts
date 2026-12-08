// test/tenant-db.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTenantDbFactory, type TenantCredentials } from '../src/tenant-db.ts';
import { assertTenantId, tenantPk } from '../src/tenant.ts';

const creds = (expiresAt: number): TenantCredentials => ({
  accessKeyId: 'AKIA_TEST',
  secretAccessKey: 'secret',
  sessionToken: 'token',
  expiration: new Date(expiresAt),
});

test('accepts valid tenant IDs and builds the partition key', () => {
  assert.equal(tenantPk('sv-adler'), 'TENANT#sv-adler');
});

test('rejects tenant IDs with wildcards, separators or uppercase letters', () => {
  for (const bad of ['sv*', 'sv#1', 'SV-Adler', 'a', '', 'sv adler', '-sv']) {
    assert.throws(() => assertTenantId(bad), /Invalid tenant ID/);
  }
});

test('assumes the role only once per tenant while the credentials are valid', async () => {
  let now = 0;
  const calls: string[] = [];
  const tenantDb = createTenantDbFactory({
    now: () => now,
    assumeRole: async (tenantId) => {
      calls.push(tenantId);
      return creds(now + 900_000);
    },
  });

  const first = await tenantDb('sv-adler');
  now = 500_000;
  const second = await tenantDb('sv-adler');
  assert.equal(first, second);
  assert.deepEqual(calls, ['sv-adler']);

  now = 850_000; // less than 60 seconds left: fetch new credentials
  const third = await tenantDb('sv-adler');
  assert.notEqual(third, second);
  assert.deepEqual(calls, ['sv-adler', 'sv-adler']);
});

test('keeps separate clients per tenant and limits the cache size', async () => {
  const calls: string[] = [];
  const tenantDb = createTenantDbFactory({
    maxTenants: 2,
    now: () => 0,
    assumeRole: async (tenantId) => {
      calls.push(tenantId);
      return creds(900_000);
    },
  });

  const a = await tenantDb('sv-adler');
  const b = await tenantDb('sv-biber');
  assert.notEqual(a, b);
  await tenantDb('sv-chamaeleon'); // evicts sv-adler
  await tenantDb('sv-adler');
  assert.deepEqual(calls, ['sv-adler', 'sv-biber', 'sv-chamaeleon', 'sv-adler']);
});
