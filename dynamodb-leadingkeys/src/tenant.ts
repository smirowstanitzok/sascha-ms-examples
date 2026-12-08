// src/tenant.ts
// Rules for tenant IDs and keys. Everything that ends up in a partition key goes through here.

// Lowercase letters, digits and hyphens, 3 to 40 characters.
// That also fits the allowed characters of an STS session tag and a RoleSessionName.
const TENANT_ID = /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/;

export function assertTenantId(value: unknown): string {
  if (typeof value !== 'string' || !TENANT_ID.test(value)) {
    throw new Error('Invalid tenant ID');
  }
  return value;
}

// Partition key of all items belonging to a tenant, e.g. "TENANT#sv-adler".
export function tenantPk(tenantId: string): string {
  return `TENANT#${assertTenantId(tenantId)}`;
}

export function memberSk(memberId: string): string {
  return `MEMBER#${memberId}`;
}
