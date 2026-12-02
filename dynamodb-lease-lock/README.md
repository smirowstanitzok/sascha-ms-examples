# DynamoDB Lock: A Distributed Lease Lock for Lambda

Example code for the article:

- English: [DynamoDB Lock: A Distributed Lease Lock for Lambda](https://sascha-ms.de/en/dynamodb-lock-lambda-lease)
- German: [DynamoDB Lock: Verteilte Sperre für Lambda mit Lease](https://sascha-ms.de/2026/4706-dynamodb-lock-lambda)

A nightly billing Lambda for a fictional bike rental shop uses a DynamoDB lease lock with heartbeat and fencing token, so that two simultaneous runs never bill twice.

## Files

| File | Purpose |
| --- | --- |
| `src/lease-lock.ts` | `LeaseLock` class: acquire, renew, release, `withLock` with heartbeat and AbortSignal |
| `src/fenced-write.ts` | Writes the run result only if no higher fencing token has written already |
| `src/billing-run.ts` | Lambda handler for the nightly billing run |
| `test/lease-lock.test.ts` | Tests with the Node.js test runner and aws-sdk-client-mock |
| `lib/lock-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK stack: DynamoDB table, Lambda function, nightly schedule |

## Run it

```bash
npm install
npm test            # 7 tests, no AWS account needed
npm run typecheck
npx cdk synth
npx cdk bootstrap   # once per account and region
npx cdk deploy
```

## Tested with

Node.js 22, TypeScript 7.0.2, aws-cdk-lib 2.278.0, AWS SDK for JavaScript v3 3.1183.0.
