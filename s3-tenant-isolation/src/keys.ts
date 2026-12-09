// src/keys.ts
// Validate tenant IDs and file names strictly before they end up
// in S3 keys or session tags.
const TENANT_ID = /^[a-z0-9][a-z0-9-]{2,39}$/;
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

export const TENANT_ROOT = 'tenants';

export class InvalidInputError extends Error {}

export function assertTenantId(value: unknown): string {
  if (typeof value !== 'string' || !TENANT_ID.test(value)) {
    throw new InvalidInputError('Invalid tenant ID');
  }
  return value;
}

export function assertFileName(value: unknown): string {
  if (typeof value !== 'string' || !FILE_NAME.test(value) || value.includes('..')) {
    throw new InvalidInputError('Invalid file name');
  }
  return value;
}

// The trailing slash is intentional: "tenants/tsv-nord/" does not match
// "tenants/tsv-nord-2/".
export function tenantPrefix(tenantId: string): string {
  return `${TENANT_ROOT}/${assertTenantId(tenantId)}/`;
}

export function objectKey(tenantId: string, fileName: unknown): string {
  return tenantPrefix(tenantId) + assertFileName(fileName);
}
