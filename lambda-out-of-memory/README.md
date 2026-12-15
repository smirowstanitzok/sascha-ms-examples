# Lambda out of memory error: find and fix memory crashes

Example code for the article:

- English: https://sascha-ms.de/en/lambda-out-of-memory-error
- German: https://sascha-ms.de/2026/5764-lambda-out-of-memory

A fictional city library exports all loans as NDJSON to S3. A Lambda function turns the export into a CSV report. The example compares a buffered handler (loads the whole file, crashes with large files) with a streamed handler (constant memory), measures memory from inside the function, publishes a `MemoryUsedPercent` metric via Embedded Metric Format and alarms above 85 percent.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4: S3 trigger on `loans/*.ndjson`, least-privilege IAM, CloudWatch alarm on the custom metric |
| `src/csv.ts` | CSV escaping, row conversion, report key (different prefix to avoid recursive triggers) |
| `src/memory.ts` | Memory snapshot incl. peak RSS (`process.resourceUsage().maxRSS`) and EMF metric |
| `src/report-buffered.ts` | Anti-pattern: four copies of the data in memory |
| `src/convert.ts` | Line-by-line NDJSON to CSV conversion with backpressure |
| `src/report-streamed.ts` | Streamed handler with `@aws-sdk/lib-storage` multipart upload and abort on error |
| `src/bounded-cache.ts` | LRU cache with an upper bound for warm invocations |
| `scripts/generate-loans.ts` | Generates a test file with fictional loans |
| `scripts/compare.ts` | Measures peak memory of the buffered vs. streamed variant locally |
| `test/*.test.ts` | Tests with `node:test` |
| `queries/*.txt` | CloudWatch Logs Insights queries for memory usage and OOM crashes |

## Run

```bash
npm install
npm run typecheck
npm test

# Compare memory locally (no AWS needed)
npx tsx scripts/generate-loans.ts 500000 loans.ndjson
npx tsx scripts/compare.ts buffered loans.ndjson
npx tsx scripts/compare.ts streamed loans.ndjson

# Optional: limit the heap to see "JavaScript heap out of memory"
node --max-old-space-size=128 --import tsx scripts/compare.ts buffered loans.ndjson

# Serverless Framework v4
serverless deploy --stage dev
aws s3 cp loans.ndjson s3://library-loans-dev-<ACCOUNT-ID>/loans/2026-11.ndjson
serverless logs --function loanReport --stage dev --tail
serverless remove --stage dev   # empty the bucket first
```

## Tested with

Node.js 22.23, TypeScript 7.0, `@aws-sdk/client-s3` and `@aws-sdk/lib-storage` 3.1190, tsx 4.23. The Lambda runtime in `serverless.yml` is `nodejs24.x`. The Serverless deployment was not run as part of the tests (no AWS credentials).
