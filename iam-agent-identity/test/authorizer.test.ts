// test/authorizer.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import type { APIGatewayRequestAuthorizerEventV2 } from 'aws-lambda';
import { createAuthorizer } from '../src/authorizer.js';
import { isAllowedSubject } from '../src/subject-policy.js';

const ISSUER = 'https://example-endpoint.workloads.tokens.sts.global.api.aws';
const AUDIENCE = 'https://radverleih-api.example.com';
const GATEWAY = 'spiffe://111122223333.aws.internal/eu-central-1/bedrock-agentcore/gateway/radverleih-tools';

// Local key instead of a real IAM provider, so the test runs without an AWS account.
const { privateKey, publicKey } = await generateKeyPair('RS256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256' };
const authorize = createAuthorizer(
  { issuer: ISSUER, audience: AUDIENCE, allowedSubjects: [`${GATEWAY}/*`], maxTokenAgeSeconds: 900 },
  createLocalJWKSet({ keys: [jwk] }),
);

async function token(claims: { sub?: string; aud?: string; iss?: string; exp?: string } = {}) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject(claims.sub ?? `${GATEWAY}/gw-12345`)
    .setAudience(claims.aud ?? AUDIENCE)
    .setIssuer(claims.iss ?? ISSUER)
    .setIssuedAt()
    .setJti(crypto.randomUUID())
    .setExpirationTime(claims.exp ?? '5m')
    .sign(privateKey);
}

const eventWith = (authorization?: string) =>
  ({ headers: authorization ? { authorization } : {} }) as unknown as APIGatewayRequestAuthorizerEventV2;

test('accepts a valid JWT-SVID from the gateway', async () => {
  const result = await authorize(eventWith(`Bearer ${await token()}`));
  assert.equal(result.isAuthorized, true);
  assert.equal(result.context.agent, `${GATEWAY}/gw-12345`);
});

test('rejects a token for a different audience', async () => {
  const result = await authorize(eventWith(`Bearer ${await token({ aud: 'https://other-api.example.com' })}`));
  assert.equal(result.isAuthorized, false);
});

test('rejects an unknown agent even if the signature is valid', async () => {
  const stranger = 'spiffe://111122223333.aws.internal/eu-central-1/bedrock-agentcore/runtime/marketing_agent/rt-1';
  const result = await authorize(eventWith(`Bearer ${await token({ sub: stranger })}`));
  assert.equal(result.isAuthorized, false);
});

test('rejects an expired token', async () => {
  const result = await authorize(eventWith(`Bearer ${await token({ exp: '-1m' })}`));
  assert.equal(result.isAuthorized, false);
});

test('rejects requests without a bearer token', async () => {
  const result = await authorize(eventWith());
  assert.equal(result.isAuthorized, false);
});

test('pattern with /* only covers identifiers below the path', () => {
  assert.equal(isAllowedSubject(`${GATEWAY}/gw-1`, [`${GATEWAY}/*`]), true);
  assert.equal(isAllowedSubject(`${GATEWAY}-fake/gw-1`, [`${GATEWAY}/*`]), false);
  assert.equal(isAllowedSubject(`${GATEWAY}/../runtime/x`, [`${GATEWAY}/*`]), false);
});
