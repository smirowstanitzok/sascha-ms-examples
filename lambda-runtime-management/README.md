# Lambda Runtime Management: Auto, FunctionUpdate, Manual

Example code for the article:

- English: https://sascha-ms.de/en/lambda-runtime-management
- German: https://sascha-ms.de/2026/5687-lambda-runtime-management

It shows how to set the Lambda runtime update mode with the Serverless Framework and AWS CDK, how to pin a runtime version temporarily for a rollback, and how to find functions that no longer receive runtime patches.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4: `runtimeManagement` at provider and function level |
| `src/catalog.ts` | Minimal handler for the fictional bookshop |
| `lib/bookshop-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK: `FUNCTION_UPDATE` with version and alias, optional emergency pin via context |
| `scripts/classify.ts` | Pure assessment logic (no AWS calls) |
| `scripts/audit-runtime-modes.ts` | Lists all functions in a Region and reports pinned or stale functions |
| `scripts/classify.test.ts` | Tests with `node:test` |
| `logs-insights.txt` | CloudWatch Logs Insights query for runtime versions in `INIT_START` lines |
| `scp-deny-pinning.json` | Example SCP that blocks `lambda:PutRuntimeManagementConfig` |

## Run

```bash
npm install
npx tsc --noEmit
npm test

# CDK (synth works without AWS credentials)
npx cdk synth
npx cdk synth -c catalogRuntimePin=arn:aws:lambda:eu-central-1::runtime:<HASH>

# Audit (needs lambda:ListFunctions and lambda:GetRuntimeManagementConfig)
AWS_REGION=eu-central-1 MAX_DAYS=30 npm run audit

# Serverless Framework v4
serverless deploy --stage dev
```

## Tested with

- Node.js 22.23
- TypeScript 5.9
- aws-cdk-lib 2.279.0, aws-cdk CLI 2.1150.0
- @aws-sdk/client-lambda 3.1189.0

The examples use a fictional bookshop. Deploying them creates real AWS resources; remove them afterwards with `npx cdk destroy` or `serverless remove`.
