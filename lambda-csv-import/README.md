# CSV import with Lambda: streaming large files from S3

Example code for the article:

- English: [CSV import with Lambda: streaming large files from S3](https://sascha-ms.de/en/csv-import-lambda-s3)
- German: [CSV-Import mit Lambda: große Dateien aus S3 streamen](https://sascha-ms.de/2026/5302-csv-import-mit-lambda)

A fictional city library uploads its media inventory as a CSV file to S3. A Lambda function reads the file as a stream with `csv-parse`, validates every row and writes valid rows to DynamoDB in batches of 25 with `BatchWriteItem`, retrying unprocessed items with exponential backoff and jitter. Memory usage stays roughly constant regardless of the file size. An `AbortController` stops the import cleanly shortly before the Lambda timeout.

## Files

| File | Purpose |
| --- | --- |
| `src/import-csv.ts` | Streams and validates the CSV, collects batches of 25 |
| `src/batch-writer.ts` | `BatchWriteItem` with retries for `UnprocessedItems` |
| `src/handler.ts` | Lambda handler for S3 events with a time budget |
| `serverless.yml` | Serverless Framework v4: bucket, DynamoDB table, SQS on-failure destination |
| `test/import-csv.test.ts` | Seven tests with the built-in Node test runner |
| `scripts/memory-test.ts` | Streams 500,000 generated rows and prints the maximum heap |
| `sample.csv` | Four sample rows, one of them invalid |

## Run

```bash
npm install
npm test                          # local tests, no AWS account needed
npm run typecheck
npm run memory-test -- 500000     # compare with 2000000: the heap stays flat
serverless deploy --stage dev     # needs an AWS account
aws s3 cp sample.csv s3://library-import-dev-<ACCOUNT-ID>/imports/inventory.csv
serverless logs -f csvImport --stage dev --tail
```

Clean up: empty the bucket, then run `serverless remove --stage dev`.

## Tested with

Node.js 22.23, TypeScript 7.0.2, csv-parse 7.0.3, AWS SDK for JavaScript 3.1186.0 (`npm test` 7/7 green, `tsc --noEmit` without errors). The `serverless.yml` targets Serverless Framework 4 and the `nodejs24.x` runtime.
