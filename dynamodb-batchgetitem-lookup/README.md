# DynamoDB BatchGetItem: handling UnprocessedKeys

Example code for the article:

- English: [DynamoDB BatchGetItem: handling UnprocessedKeys](https://sascha-ms.de/en/dynamodb-batchgetitem-unprocessedkeys)
- German: [DynamoDB BatchGetItem: UnprocessedKeys richtig abholen](https://sascha-ms.de/2026/6260-dynamodb-batchgetitem)

A fictional ticket shop exposes `POST /tickets/lookup`. A Lambda function reads up to 500 ticket codes via DynamoDB `BatchGetItem`, splits them into chunks of 100, retries `UnprocessedKeys` with exponential backoff and full jitter, and answers in request order (unknown codes get `UNKNOWN`). If keys are still open after all attempts, the API responds with `503` and `Retry-After`.

## Files

| File | Purpose |
| --- | --- |
| `src/batch-get.ts` | `batchGetAll()`: dedupe, chunking, retry loop with backoff and jitter |
| `src/handler.ts` | Lambda handler for the HTTP API |
| `lib/ticket-lookup-stack.ts` | AWS CDK stack: DynamoDB table, Lambda (Node.js 24, ARM), HTTP API |
| `bin/app.ts` | CDK app entry point |
| `test/batch-get.test.ts` | Tests for the read loop (Vitest + aws-sdk-client-mock) |
| `test/handler.test.ts` | Tests for the handler |

## Run

```bash
npm install
npm run typecheck
npm test          # 11 tests, no AWS credentials needed
npx cdk synth
npx cdk deploy    # needs AWS credentials and a bootstrapped account
npx cdk destroy   # removes everything, including the table
```

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.279.0, AWS SDK for JavaScript v3.1194, Vitest 5.1, aws-sdk-client-mock 4.1.
