// src/authorizer.ts
import type {
  APIGatewayRequestAuthorizerEventV2,
  APIGatewaySimpleAuthorizerWithContextResult,
} from 'aws-lambda';
import type { JWTVerifyGetKey } from 'jose';
import { parseAllowedSubjects } from './subject-policy.js';
import { remoteJwksFor, verifySvid, type SvidConfig } from './verify-svid.js';

export type AgentContext = { agent: string };
type AuthorizerResult = APIGatewaySimpleAuthorizerWithContextResult<AgentContext>;

export function createAuthorizer(config: SvidConfig, getKey: JWTVerifyGetKey) {
  return async (event: APIGatewayRequestAuthorizerEventV2): Promise<AuthorizerResult> => {
    const header = event.headers?.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      console.warn(JSON.stringify({ msg: 'svid_rejected', reason: 'missing_token' }));
      return { isAuthorized: false, context: { agent: '' } };
    }

    const result = await verifySvid(token, config, getKey);
    if (!result.ok) {
      // Never log the token itself, only the reason
      console.warn(JSON.stringify({ msg: 'svid_rejected', reason: result.reason }));
      return { isAuthorized: false, context: { agent: '' } };
    }

    console.info(JSON.stringify({ msg: 'svid_accepted', agent: result.subject, jti: result.tokenId }));
    return { isAuthorized: true, context: { agent: result.subject } };
  };
}

const config: SvidConfig = {
  issuer: process.env.SVID_ISSUER ?? '',
  audience: process.env.SVID_AUDIENCE ?? '',
  allowedSubjects: parseAllowedSubjects(process.env.ALLOWED_SUBJECTS),
  maxTokenAgeSeconds: 900,
};

// Created outside the handler: the JWKS cache survives warm invocations.
export const handler = createAuthorizer(
  config,
  config.issuer ? remoteJwksFor(config.issuer) : async () => { throw new Error('SVID_ISSUER is missing'); },
);
