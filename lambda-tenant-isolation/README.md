# Lambda tenant isolation: club reports per tenant

Example code for the article **“Lambda tenant isolation: separate SaaS tenants safely”**:

- English: https://sascha-ms.de/en/lambda-tenant-isolation
- German: https://sascha-ms.de/2026/4814-lambda-tenant-isolation

A small fictional platform for sports clubs. Every club is a tenant. One Lambda function with
`TenancyConfig: PER_TENANT` creates a membership fee report and keeps club data in module scope and `/tmp`,
which is safe because an execution environment only ever serves one tenant.

## Files

| File | Purpose |
| --- | --- |
| `src/tenant-id.ts` | Format check and registry check for tenant IDs |
| `src/authorizer.ts` | Demo Lambda authorizer: maps a bearer token to a club and returns it as `context.tenantId` |
| `src/report.ts` | Tenant-isolated function, reads `context.tenantId`, caches per environment |
| `src/router.ts` | SQS router without isolation, invokes the report function asynchronously with `TenantId` |
| `lib/club-stack.ts` | AWS CDK stack: REST API with `X-Amz-Tenant-Id` mapping from the authorizer, SQS queue, DLQ |
| `bin/app.ts` | CDK app |
| `serverless.yml` | Alternative with the Serverless Framework v4 (`resources.extensions` adds `TenancyConfig`) |
| `test/tenant.test.ts` | Tests with the Node.js test runner |

## Run

```bash
npm install
npm run typecheck
npm test
npm run synth
npx cdk bootstrap   # once per account and region
npm run deploy
```

Try it after the deployment:

```bash
API_URL=$(aws cloudformation describe-stacks --stack-name ClubReportStack \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)
curl -s -H "Authorization: Bearer token-gruenwald" "$API_URL"
```

The demo tokens and the tenant list are hard-coded in `lib/club-stack.ts`. Replace them with a real
JWT check and a tenant registry before using this anywhere else. Delete the stack with `npx cdk destroy`.

## Tested with

Node.js 22, TypeScript 7.0.2, aws-cdk-lib 2.278.0, AWS CDK CLI 2.1149.0, @aws-sdk/client-lambda 3.1184.0
(type check, 6 tests and `cdk synth`; not deployed to a real AWS account).
