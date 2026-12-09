# S3 tenant isolation: one prefix per tenant with IAM

Example code for the article [S3 tenant isolation: one prefix per tenant with IAM](https://sascha-ms.de/en/s3-tenant-isolation) (German version: [S3 Mandantentrennung: ein Präfix pro Mandant per IAM](https://sascha-ms.de/2026/5320-s3-mandantentrennung)).

A fictional club file store ("Vereinsheim"): every sports club is a tenant with its own prefix `tenants/<tenantId>/` in a shared S3 bucket. The Lambda function assumes a data role with the session tag `tenantId`, and IAM policy variables (`${aws:PrincipalTag/tenantId}`) limit every session to its own prefix.

## Files

| File | Purpose |
|---|---|
| `bin/app.ts` | CDK app entry point |
| `lib/tenant-files-stack.ts` | Bucket, data role with session tags, Lambda, HTTP API with JWT authorizer |
| `src/keys.ts` | Strict validation of tenant IDs and file names, key building |
| `src/tenant-credentials.ts` | `AssumeRole` with session tag, credential cache per tenant |
| `src/handler.ts` | Routes: list files, presigned upload and download URLs |
| `test/*.test.ts` | Vitest tests for keys, credential cache and the generated IAM policies |
| `cdk.json` | Context values: JWT issuer, audience, web origin |

## Run

```bash
npm install
npm test
npx cdk synth
npx cdk deploy \
  -c jwtIssuer=https://login.example.com/ \
  -c jwtAudience=vereinsheim-web \
  -c webOrigin=https://app.example.com
```

Tests and `cdk synth` run without AWS credentials. Deploying requires an AWS account and an identity provider that issues JWTs with a `tenant_id` claim.

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.278.0, AWS SDK for JavaScript v3 (3.1187.0), Vitest 3.2.
