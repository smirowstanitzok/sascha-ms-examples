# IAM Agent Identity: verify JWT-SVIDs in a Lambda authorizer

Example code for the article **[IAM Agent Identity: give every AI agent on AWS a name](https://sascha-ms.de/en/iam-agent-identity)** ([German version](https://sascha-ms.de/2026/4956-iam-agent-identity)).

An AgentCore gateway with an IAM agent and workload identity (preview since December 1, 2026) calls an HTTP API with a short-lived JWT-SVID. A Lambda authorizer verifies signature, issuer, audience, algorithm, expiry and token age, and only lets through SPIFFE identifiers from an allow list. The business function logs which agent called it. The domain (a bike rental shop) is fictional.

## Files

| File | Purpose |
| --- | --- |
| `src/subject-policy.ts` | Allow list for SPIFFE identifiers, patterns with trailing `/*` |
| `src/verify-svid.ts` | JWT-SVID verification with `jose` (remote JWKS of the IAM provider) |
| `src/authorizer.ts` | HTTP API Lambda authorizer (payload 2.0, simple responses) |
| `src/availability.ts` | Sample business function that logs the calling agent |
| `test/authorizer.test.ts` | Tests with a local RSA key, no AWS account needed |
| `serverless.yml` | Serverless Framework v4 setup (HTTP API, authorizer, parameters) |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy (needs an AWS account and the issuer URL from the IAM console, provider > Outbound signer):

```bash
npx serverless deploy --param="svidIssuer=https://YOUR-ENDPOINT-ID.workloads.tokens.sts.global.api.aws"
```

Set `svidAudience` to the audience of your gateway target and `allowedSubjects` to the identifier pattern of your gateway.

## Tested with

Node.js 22, TypeScript 5.9, jose 6.2, tsx 4.23 (type check and tests on December 4, 2026). Not deployed against a real account: IAM agent and workload identity is a preview and may change.
