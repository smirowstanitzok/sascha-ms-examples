# Throttling with DynamoDB: at most one run per window

Example code for the article [Throttling with DynamoDB: at most one run per window](https://sascha-ms.de/en/throttling-with-dynamodb) (German version: [Throttle mit DynamoDB: höchstens ein Lauf pro Zeitfenster](https://sascha-ms.de/2026/7333-throttle-mit-dynamodb)).

A fictional bakery rebuilds the product export of a branch at most once per minute. The first stock change starts a time window with a conditional write in DynamoDB and triggers an immediate run. Further changes within the window schedule exactly one trailing run as a delayed SQS message, which processes the latest state at the end of the window.

## Files

| File | Purpose |
| --- | --- |
| `src/throttle.ts` | Decision logic: run now, schedule a trailing run or drop |
| `src/dynamo-throttle-store.ts` | Throttle state in DynamoDB with conditional writes and `ReturnValuesOnConditionCheckFailure` |
| `src/on-stock-change.ts` | EventBridge handler: stores the stock level and sends an immediate or delayed SQS message |
| `src/on-export-message.ts` | SQS handler with partial batch response: rebuilds the export, handles trailing runs |
| `src/rebuild-export.ts` | The actual work: query all products of a branch and write JSON to S3 |
| `lib/throttle-stack.ts` | AWS CDK stack: two tables, bucket, queue with DLQ, EventBridge rule, two functions |
| `bin/app.ts` | CDK app entry point |
| `test/memory-throttle-store.ts` | In-memory store that mirrors the DynamoDB conditions |
| `test/throttle.test.ts` | Vitest tests including a three-minute simulation |

## Run

```bash
npm install
npm run build   # tsc --noEmit
npm test        # vitest run
npx cdk synth

# Deploy (requires AWS credentials and a bootstrapped CDK environment)
npx cdk deploy
```

Send test events:

```bash
for i in $(seq 1 20); do
  aws events put-events --entries '[{"Source":"bakery.till","DetailType":"StockChanged","Detail":"{\"branchId\":\"altona\",\"productId\":\"pretzel\",\"quantity\":'"$((40 - i))"'}"}]'
  sleep 3
done
```

Clean up with `npx cdk destroy`.

## Tested with

- Node.js 22.24 (local tests), runtime `nodejs22.x` on arm64 in Lambda
- TypeScript 5.9, Vitest 5.1.2
- AWS SDK for JavaScript v3.1200.0
- AWS CDK 2.280.1 (aws-cdk-lib), CDK CLI 2.1153.0, esbuild 0.28
