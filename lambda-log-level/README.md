# Lambda log level: JSON logging without code changes

Example code for the article
[Lambda log level: JSON logging without code changes](https://sascha-ms.de/en/lambda-log-level)
(German version: [Lambda Log-Level setzen: JSON-Logs ohne Codeänderung](https://sascha-ms.de/2026/5936-lambda-log-level)).

A fictional bike rental shows how to switch Lambda functions to the JSON log format, set application and
system log levels with the Serverless Framework and AWS CDK, and audit the logging configuration of all
functions in an account.

## Files

| File | Purpose |
| --- | --- |
| `src/return-bike.ts` | HTTP handler that logs with `console.debug/info/warn/error` (one object per line) |
| `src/station-stats.ts` | Nightly job that only reports warnings (application log level `WARN`) |
| `serverless.yml` | `provider.logs.lambda` with `logFormat: JSON`, plus a function-level override |
| `cdk/lib/bike-rental-stack.ts` | Same setup with `loggingFormat`, `applicationLogLevelV2`, `systemLogLevelV2` |
| `cdk/bin/app.ts` | CDK app entry point |
| `scripts/assess.ts` | Pure function that rates a function's `LoggingConfig` |
| `scripts/audit-logging.ts` | Read-only audit over all functions in a region (`lambda:ListFunctions`) |
| `test/*.test.ts` | Vitest tests incl. paging with `aws-sdk-client-mock` |

## Run

```bash
npm install
npm run typecheck
npm test
npm run cdk:synth           # no AWS credentials needed
AWS_PROFILE=readonly AWS_REGION=eu-central-1 npm run audit:logging
npx serverless deploy       # Serverless Framework v4, deploys to your account
```

The audit exits with code 1 if it finds at least one warning, so it also works in CI.

## Tested with

Node.js 22, TypeScript 6.0.3, aws-cdk-lib 2.279.0, @aws-sdk/client-lambda 3.1192.0, Vitest 5.1.2
(December 2026). `tsc --noEmit`, the tests and `cdk synth` were run locally; the deployment itself was not.
