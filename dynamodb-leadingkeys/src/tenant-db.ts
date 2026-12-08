// src/tenant-db.ts
// Returns a DynamoDB client per tenant that only works with that tenant's temporary credentials.
import { STSClient, AssumeRoleCommand } from '@aws-sdk/client-sts';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { assertTenantId } from './tenant.ts';

export interface TenantCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken: string;
  expiration: Date;
}

export type AssumeTenantRole = (tenantId: string) => Promise<TenantCredentials>;

interface CacheEntry {
  client: DynamoDBDocumentClient;
  expiresAt: number;
}

export interface TenantDbOptions {
  assumeRole: AssumeTenantRole;
  now?: () => number;
  refreshMarginMs?: number;
  maxTenants?: number;
}

export function createTenantDbFactory(options: TenantDbOptions) {
  const now = options.now ?? Date.now;
  const refreshMarginMs = options.refreshMarginMs ?? 60_000;
  const maxTenants = options.maxTenants ?? 100;
  const cache = new Map<string, CacheEntry>();

  return async function tenantDb(rawTenantId: string): Promise<DynamoDBDocumentClient> {
    const tenantId = assertTenantId(rawTenantId);
    const cached = cache.get(tenantId);
    if (cached && cached.expiresAt - refreshMarginMs > now()) {
      return cached.client;
    }

    const credentials = await options.assumeRole(tenantId);
    const client = DynamoDBDocumentClient.from(new DynamoDBClient({ credentials }));

    // Keep the cache small: a warm Lambda environment should not collect clients forever.
    if (!cache.has(tenantId) && cache.size >= maxTenants) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(tenantId, { client, expiresAt: credentials.expiration.getTime() });
    return client;
  };
}

// Production variant: assumes the tenant role with the session tag "tenantId".
export function stsAssumeTenantRole(roleArn: string, sts = new STSClient({})): AssumeTenantRole {
  return async (tenantId) => {
    const result = await sts.send(
      new AssumeRoleCommand({
        RoleArn: roleArn,
        RoleSessionName: `tenant-${tenantId}`,
        DurationSeconds: 900,
        Tags: [{ Key: 'tenantId', Value: tenantId }],
      }),
    );
    const c = result.Credentials;
    if (!c?.AccessKeyId || !c.SecretAccessKey || !c.SessionToken || !c.Expiration) {
      throw new Error('STS returned no complete credentials');
    }
    return {
      accessKeyId: c.AccessKeyId,
      secretAccessKey: c.SecretAccessKey,
      sessionToken: c.SessionToken,
      expiration: c.Expiration,
    };
  };
}
