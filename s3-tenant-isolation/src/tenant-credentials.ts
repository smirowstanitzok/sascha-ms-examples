// src/tenant-credentials.ts
// Fetches short-lived credentials with a session tag per tenant and caches
// them in the warm Lambda container.
import { AssumeRoleCommand, STSClient } from '@aws-sdk/client-sts';
import { assertTenantId } from './keys';

export interface TenantCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
  expiration: Date;
}

const sts = new STSClient({});
const cache = new Map<string, TenantCredentials>();

// 15-minute session, refreshed once less than 6 minutes remain. This keeps
// every presigned URL (5 minutes) valid until it expires.
const SESSION_SECONDS = 900;
const REFRESH_MARGIN_MS = 6 * 60_000;
const MAX_CACHED_TENANTS = 200;

export async function credentialsForTenant(
  tenantId: string,
  roleArn = process.env.TENANT_DATA_ROLE_ARN,
): Promise<TenantCredentials> {
  if (!roleArn) throw new Error('TENANT_DATA_ROLE_ARN is not set');
  assertTenantId(tenantId);

  const cached = cache.get(tenantId);
  if (cached && cached.expiration.getTime() - Date.now() > REFRESH_MARGIN_MS) {
    return cached;
  }

  const { Credentials: c } = await sts.send(
    new AssumeRoleCommand({
      RoleArn: roleArn,
      RoleSessionName: `tenant-${tenantId}`,
      DurationSeconds: SESSION_SECONDS,
      Tags: [{ Key: 'tenantId', Value: tenantId }],
    }),
  );
  if (!c?.AccessKeyId || !c.SecretAccessKey || !c.SessionToken || !c.Expiration) {
    throw new Error('STS returned incomplete credentials');
  }

  const credentials: TenantCredentials = {
    accessKeyId: c.AccessKeyId,
    secretAccessKey: c.SecretAccessKey,
    sessionToken: c.SessionToken,
    expiration: c.Expiration,
  };
  if (cache.size >= MAX_CACHED_TENANTS) cache.clear();
  cache.set(tenantId, credentials);
  return credentials;
}

// For tests only: clear the cache.
export function clearCredentialCache(): void {
  cache.clear();
}
