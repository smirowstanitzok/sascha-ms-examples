# CloudWatch Logs Insights queries for AWS Lambda

Example code for the article:

- English: [CloudWatch Logs Insights queries for AWS Lambda](https://sascha-ms.de/en/cloudwatch-logs-insights-queries-lambda)
- German: [CloudWatch Logs Insights: 10 Abfragen für Lambda](https://sascha-ms.de/2026/5921-cloudwatch-logs-insights-lambda)

A small Lambda function for a fictional bike rental that writes structured log lines, saved Logs Insights queries as code with the Serverless Framework, and a TypeScript script that runs the queries from the terminal or CI.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Function `book` plus three `AWS::Logs::QueryDefinition` resources (memory, cold starts, errors) |
| `src/book.ts` | Booking handler that logs one JSON line per business event |
| `scripts/queries.ts` | The Logs Insights queries from the article in one place |
| `scripts/insights.ts` | Starts a query with `StartQuery`, polls `GetQueryResults` and prints a table |
| `scripts/insights.test.ts` | Tests for the table helper with `node:test` (no AWS access needed) |

## Run

```bash
npm install
npm test
npm run typecheck
```

With AWS credentials in your terminal:

```bash
npx serverless deploy --stage dev
npx tsx scripts/insights.ts memory /aws/lambda/bike-rental-dev-book 24
```

Available queries: `errors`, `timeouts`, `memory`, `coldstarts`, `duration`, `cost`. The script needs `logs:StartQuery` and `logs:GetQueryResults`. Queries are billed by the amount of data scanned, so keep the time range short.

## Tested with

- Node.js 22.23
- TypeScript 5.9
- @aws-sdk/client-cloudwatch-logs 3.1192
- Serverless Framework v4 (`serverless.yml` validated as YAML; deployment not run here)
