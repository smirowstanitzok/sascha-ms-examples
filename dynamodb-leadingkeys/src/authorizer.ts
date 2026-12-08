// src/authorizer.ts
// DEMO ONLY: maps fixed tokens to tenants. In a real system a JWT authorizer
// reads the tenant from a verified claim.
import type { APIGatewayRequestAuthorizerEventV2 } from 'aws-lambda';

const tokens: Record<string, string> = JSON.parse(process.env.DEMO_TOKENS ?? '{}');

export async function handler(event: APIGatewayRequestAuthorizerEventV2) {
  const header = event.headers?.authorization ?? '';
  const token = header.replace(/^Bearer\s+/i, '');
  const tenantId = tokens[token];
  if (!tenantId) {
    return { isAuthorized: false };
  }
  return { isAuthorized: true, context: { tenantId } };
}
