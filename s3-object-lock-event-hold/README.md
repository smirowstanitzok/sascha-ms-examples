# S3 Object Lock with event holds: retention that starts with an event

Example code for the article
- English: [S3 Object Lock event holds: retention after an event](https://sascha-ms.de/en/s3-object-lock-event-hold)
- German: [S3 Object Lock mit Event Hold: Frist ab Vertragsende](https://sascha-ms.de/2026/5478-s3-object-lock-event-hold)

A small contract archive for a fictional bike rental: a `ContractSigned` event stores the contract in an S3 bucket with Object Lock and an **event hold**, a `ContractEnded` event releases the hold, and S3 fixes the retain-until date at "release time + duration".

## Files

| File | Purpose |
| --- | --- |
| `bin/app.ts` | CDK app, reads `lockMode` and `holdDays` from the context |
| `lib/contract-archive-stack.ts` | Bucket with Object Lock, default event hold, bucket policy guardrails, two Lambdas, EventBridge bus and DLQ |
| `src/retention.ts` | Pure functions that build the S3 requests |
| `src/store-contract.ts` | Lambda: stores a contract with an event hold (idempotent via `If-None-Match`) |
| `src/release-hold.ts` | Lambda: releases the event hold when the contract ends |
| `scripts/show-retention.ts` | Prints the Object Lock status of a contract |
| `test/*.test.ts` | Unit tests and CDK assertion tests (no AWS account needed) |

## Run

```bash
npm install
npm run build
npm test
npx cdk synth
```

Deploy (use a sandbox account and keep `GOVERNANCE` with 1 day for tests!):

```bash
npx cdk deploy
npx cdk deploy -c lockMode=COMPLIANCE -c holdDays=2190   # production only, cannot be undone
```

> **Warning:** In `COMPLIANCE` mode nobody can delete locked versions before the retention period ends, not even the root user.

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.278, @aws-sdk/client-s3 3.1188, tsx 4.23. The Lambda functions run on Node.js 24 (arm64) and bundle their own SDK, because the event hold fields require a recent SDK version.
