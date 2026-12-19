# DynamoDB BatchWriteItem: retry UnprocessedItems safely

Example code for the article:

- English: [DynamoDB BatchWriteItem: retry UnprocessedItems safely](https://sascha-ms.de/en/dynamodb-batchwriteitem-retry)
- German: [DynamoDB BatchWriteItem: UnprocessedItems sicher wiederholen](https://sascha-ms.de/2026/6080-dynamodb-batchwriteitem)

A Lambda function reads up to 100 orders of a fictional ticket shop from an SQS queue, merges duplicate keys, writes them to DynamoDB in batches of 25 and resends `UnprocessedItems` with exponential backoff and full jitter. Whatever is still left after all attempts (or when the Lambda time budget runs out) goes back to SQS via `batchItemFailures` and ends up in a dead-letter queue after five deliveries.

## Files

| File | Purpose |
| --- | --- |
| `src/batch-writer.ts` | `batchWriteWithRetry`: resends only the unprocessed items, retries throttling errors, respects the time budget |
| `src/orders.ts` | message validation, grouping by `orderId` (newest `updatedAt` wins), chunking |
| `src/handler.ts` | SQS-triggered Lambda handler with partial batch response |
| `serverless.yml` | DynamoDB table, SQS queue with DLQ, function and IAM permission (Serverless Framework v4) |
| `test/*.test.ts` | tests with the built-in Node.js test runner and a fake client |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy (requires AWS credentials and Serverless Framework v4):

```bash
npx serverless deploy
```

## Tested with

- Node.js 22.23 (tests run via built-in type stripping, Node.js 22.18+ required)
- TypeScript 7.1.2
- @aws-sdk/client-dynamodb and @aws-sdk/lib-dynamodb 3.1194.0
- 10 tests passing (`node --test`)

`serverless deploy` was not run against a real AWS account for this example; the `serverless.yml` was checked for valid YAML only.
