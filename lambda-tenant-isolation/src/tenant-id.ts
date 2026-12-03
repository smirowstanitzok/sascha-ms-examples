// src/tenant-id.ts
// Rules for tenant IDs: lowercase letters, digits and hyphens, 3 to 40 characters.
const TENANT_PATTERN = /^[a-z0-9][a-z0-9-]{2,39}$/;

export class UnknownTenantError extends Error {
  constructor(value: string) {
    super(`Unknown or invalid tenant: ${value}`);
    this.name = "UnknownTenantError";
  }
}

/** Returns a normalized tenant ID or undefined if the format is invalid. */
export function parseTenantId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const id = value.trim().toLowerCase();
  return TENANT_PATTERN.test(id) ? id : undefined;
}

/** Reads the list of known tenants from a comma-separated environment variable. */
export function loadKnownTenants(raw: string | undefined): ReadonlySet<string> {
  const ids = (raw ?? "")
    .split(",")
    .map((part) => parseTenantId(part))
    .filter((id): id is string => id !== undefined);
  return new Set(ids);
}

/** Checks format and registry. Throws if the tenant is not allowed. */
export function requireKnownTenant(value: unknown, known: ReadonlySet<string>): string {
  const id = parseTenantId(value);
  if (!id || !known.has(id)) {
    throw new UnknownTenantError(String(value));
  }
  return id;
}
