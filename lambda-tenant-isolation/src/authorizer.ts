// src/authorizer.ts
// Demo authorizer: maps a bearer token to a club (tenant).
// In production, verify a JWT (e.g. with aws-jwt-verify) and read the tenant from a claim.
import type {
  APIGatewayAuthorizerResult,
  APIGatewayRequestAuthorizerEvent,
} from "aws-lambda";
import { loadKnownTenants, parseTenantId } from "./tenant-id";

const knownTenants = loadKnownTenants(process.env.KNOWN_TENANTS);
const demoTokens: Record<string, string> = JSON.parse(process.env.DEMO_TOKENS ?? "{}");

export function tenantForToken(
  authorization: string | undefined,
  tokens: Record<string, string>,
  known: ReadonlySet<string>,
): string | undefined {
  const token = authorization?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return undefined;
  const tenantId = parseTenantId(tokens[token]);
  return tenantId && known.has(tenantId) ? tenantId : undefined;
}

export const handler = async (
  event: APIGatewayRequestAuthorizerEvent,
): Promise<APIGatewayAuthorizerResult> => {
  const header = event.headers?.Authorization ?? event.headers?.authorization;
  const tenantId = tenantForToken(header, demoTokens, knownTenants);
  if (!tenantId) {
    // API Gateway answers this with 401 Unauthorized.
    throw new Error("Unauthorized");
  }
  return {
    principalId: tenantId,
    policyDocument: {
      Version: "2012-10-17",
      Statement: [{ Action: "execute-api:Invoke", Effect: "Allow", Resource: event.methodArn }],
    },
    // Ends up as $context.authorizer.tenantId in API Gateway.
    context: { tenantId },
  };
};
