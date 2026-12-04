// src/verify-svid.ts
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { isAllowedSubject } from './subject-policy.js';

export interface SvidConfig {
  issuer: string; // OIDC issuer of your workload identity provider
  audience: string; // exactly the audience the agent requests for this API
  allowedSubjects: readonly string[]; // allowed SPIFFE identifiers or patterns ending in "/*"
  maxTokenAgeSeconds: number; // reject older tokens even if exp is still in the future
}

export type SvidResult =
  | { ok: true; subject: string; tokenId?: string }
  | { ok: false; reason: string };

// IAM signs JWT-SVIDs with RS256 or ES384; we do not accept any other algorithm.
const ALLOWED_ALGORITHMS = ['RS256', 'ES384'];

export function remoteJwksFor(issuer: string): JWTVerifyGetKey {
  // jose caches the keys and reloads them when an unknown kid shows up
  return createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer));
}

export async function verifySvid(
  token: string,
  config: SvidConfig,
  getKey: JWTVerifyGetKey,
): Promise<SvidResult> {
  try {
    const { payload } = await jwtVerify(token, getKey, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ALLOWED_ALGORITHMS,
      maxTokenAge: `${config.maxTokenAgeSeconds}s`,
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    const subject = payload.sub ?? '';
    if (!isAllowedSubject(subject, config.allowedSubjects)) {
      return { ok: false, reason: 'subject_not_allowed' };
    }
    return { ok: true, subject, tokenId: payload.jti };
  } catch (error) {
    const code = (error as { code?: string }).code ?? 'invalid_token';
    return { ok: false, reason: code };
  }
}
