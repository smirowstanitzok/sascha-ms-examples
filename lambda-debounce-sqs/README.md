# Debounce with AWS Lambda: many changes, one run

Example code for the article [Debounce with AWS Lambda: many changes, one run](https://sascha-ms.de/en/debounce-aws-lambda-sqs) (German version: [Debounce mit Lambda: viele Änderungen, eine Verarbeitung](https://sascha-ms.de/2026/7241-debounce-mit-lambda)).

Every catalog change increments a version in DynamoDB and sends an SQS message delayed by 30 seconds. After the delay, the `flush` function processes a book only if the message still carries the latest version, or if changes have been pending longer than the upper limit (`maxWait`).

## Files

| File | Purpose |
| --- | --- |
| `src/debounce.ts` | Pure decision logic: process or skip |
| `src/record-change.ts` | EventBridge handler: increments the version and sends a delayed SQS message |
| `src/flush.ts` | SQS handler: checks the version and processes only the latest state |
| `test/debounce.test.ts` | Vitest tests including a burst of 20 changes |
| `serverless.yml` | Serverless Framework v4: DynamoDB table, SQS queue with DLQ, two functions |

## Run

```bash
npm install
npm run typecheck
npm test

# Deploy (requires AWS credentials and Serverless Framework v4)
npx serverless deploy --stage dev
```

Send test events:

```bash
for i in $(seq 1 10); do
  aws events put-events --region eu-central-1 --entries \
    '[{"Source":"library.catalog","DetailType":"BookChanged","Detail":"{\"bookId\":\"b-4711\",\"field\":\"keyword\"}"}]'
done
npx serverless logs --function flush --stage dev --startTime 2m
```

## Tested with

- Node.js 22.24 (local tests), runtime `nodejs24.x` in Lambda
- TypeScript 5.9.3, Vitest 5.1.2
- AWS SDK for JavaScript v3.1200.0
- Serverless Framework 4.50.0
