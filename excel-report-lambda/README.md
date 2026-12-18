# Create Excel files in Node.js: .xlsx reports from Lambda

Example code for the article:

- English: [Create Excel files in Node.js: .xlsx reports from Lambda](https://sascha-ms.de/en/create-excel-files-nodejs)
- German: [Excel mit Node.js erstellen: .xlsx-Bericht aus Lambda](https://sascha-ms.de/2026/6016-excel-mit-nodejs-erstellen)

A fictional bike rental creates a monthly rentals report as a formatted `.xlsx` file with [exceljs](https://github.com/exceljs/exceljs): frozen header row, filters, number formats and a total row with a real formula. The same layout is written either in memory or as a stream (`WorkbookWriter`). A Lambda function streams the report straight into S3 and returns a presigned download link. EventBridge Scheduler runs it on the 1st of every month (Europe/Berlin).

## Files

| File | Purpose |
| --- | --- |
| `src/report-layout.ts` | Columns, header style, filter, total row (shared by both variants) |
| `src/report-buffer.ts` | Variant 1: whole workbook in memory |
| `src/report-stream.ts` | Variant 2: streaming with `WorkbookWriter` |
| `src/sample-data.ts` | Deterministic demo data |
| `src/handler.ts` | Lambda handler: stream to S3 with `@aws-sdk/lib-storage`, presigned URL |
| `lib/report-stack.ts` | AWS CDK stack: bucket, function (arm64, Node.js 24), schedule |
| `bin/app.ts` | CDK app |
| `test/report.test.ts` | Tests with `node:test`, reading the file back |
| `scripts/demo.ts` | Writes a small and a large report locally |
| `scripts/measure.ts` | Measures peak memory (in memory vs. stream) |

## Run it

```bash
npm install
npm run typecheck
npm test
npm run demo                          # writes rentals-small.xlsx and rentals-large.xlsx
npx tsx scripts/measure.ts stream 100000
npx tsx scripts/measure.ts memory 100000
npx cdk synth                         # needs no AWS credentials
npx cdk deploy                        # needs an AWS account with cdk bootstrap
```

Note the `banner` in the bundling options of `lib/report-stack.ts`: without `createRequire`, the ESM bundle fails at runtime with `Dynamic require of "crypto" is not supported`, because exceljs is CommonJS.

## Tested with

Node.js 22, exceljs 4.4.0, TypeScript 7.1, aws-cdk-lib 2.279.0, AWS SDK for JavaScript v3 (3.1193.0). Lambda runtime: Node.js 24 on arm64.

Remove everything afterwards with `npx cdk destroy`.
