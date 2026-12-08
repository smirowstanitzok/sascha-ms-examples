# DynamoDB LeadingKeys: isolate tenant data with IAM

Example code for the article:

- English: https://sascha-ms.de/en/dynamodb-leadingkeys
- German: https://sascha-ms.de/2026/5269-dynamodb-leadingkeys

A small club platform (fictional) stores the data of all clubs in one DynamoDB table. The Lambda execution role has **no** table access. For each request it assumes a data role via STS with the session tag `tenantId`. The data role only allows items whose partition key is `TENANT#${aws:PrincipalTag/tenantId}` (`dynamodb:LeadingKeys` plus a `Null` condition).

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Table, data role with LeadingKeys policy, HTTP API, demo authorizer |
| `src/tenant.ts` | Strict tenant ID validation and key helpers |
| `src/tenant-db.ts` | Per-tenant DynamoDB client with STS session tag and credential cache |
| `src/authorizer.ts` | Demo-only Lambda authorizer (fixed tokens) |
| `src/members.ts` | `GET /members` and `POST /members` |
| `src/isolation-check.ts` | Tries to read another tenant's data, expects `AccessDeniedException` |
| `test/tenant-db.test.ts` | Unit tests for IDs and cache (no AWS access needed) |

## Run

```bash
npm install
npm run typecheck
npm test
serverless deploy --stage dev
serverless invoke -f isolationCheck --stage dev --data '{"tenantId":"sv-adler","targetTenantId":"sv-biber"}'
serverless remove --stage dev
```

Note: write IAM policy variables in `serverless.yml` as `Fn::Sub: TENANT#${!aws:PrincipalTag/tenantId}`, otherwise the framework tries to resolve `${aws:...}` itself.

## Tested with

- Node.js 22 (tests), runtime `nodejs24.x`
- TypeScript 7.0.2
- AWS SDK for JavaScript v3 (3.1186.0)
- Template validated with osls 3.82 (`package`) and cfn-lint

The demo authorizer is not meant for production. Use a JWT authorizer with a verified tenant claim instead.
