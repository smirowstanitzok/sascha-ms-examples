# Read Excel with Node.js: stream .xlsx files with exceljs

Example code for the article [Read Excel with Node.js: stream .xlsx files with exceljs](https://sascha-ms.de/en/read-excel-nodejs-exceljs) (German version: [Excel mit Node.js lesen](https://sascha-ms.de/2026/5727-excel-mit-nodejs-lesen)).

A fictional bakery receives a monthly supplier price list as an .xlsx file. The code reads it as a stream with the exceljs `WorkbookReader`, turns every cell into a plain value, validates each row and reports faulty rows with their row number. A Lambda function runs the same import for files uploaded to S3.

## Files

| File | Purpose |
| --- | --- |
| `scripts/create-sample.ts` | Creates a sample price list with typical pitfalls (rich text, formula, error cell, text dates) |
| `src/cell-value.ts` | Normalizes exceljs cell values (formula, rich text, hyperlink, error, dates) |
| `src/read-xlsx.ts` | Streams rows of one worksheet as objects keyed by header |
| `src/price-row.ts` | Validates a row and turns it into a typed price item |
| `src/import-price-list.ts` | Separates valid rows from faulty ones, detects duplicates |
| `src/handler.ts` | Lambda handler: reads from `incoming/`, writes a JSON report to `reports/` |
| `serverless.yml` | Serverless Framework v4 configuration with S3 trigger |
| `test/import-price-list.test.ts` | Tests with the built-in Node.js test runner |

## Run locally

```bash
npm install
npm run sample      # creates price-list.xlsx
npm run typecheck
npm test
```

## Deploy

```bash
npx serverless deploy --stage dev
aws s3 cp price-list.xlsx s3://price-list-import-dev-<ACCOUNT_ID>/incoming/price-list.xlsx
aws s3 cp s3://price-list-import-dev-<ACCOUNT_ID>/reports/price-list.json -
```

Tested with Node.js 22, TypeScript 5.9, exceljs 4.4.0 and tsx 4.
