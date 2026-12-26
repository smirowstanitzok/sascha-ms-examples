# Extract PDF data with AI: Bedrock and Lambda

Example code for the article:

- English: [Extract PDF data with AI: Bedrock and Lambda](https://sascha-ms.de/en/extract-pdf-data-ai)
- German: [PDF mit KI auslesen: Belege mit Bedrock und Lambda](https://sascha-ms.de/2026/6801-pdf-mit-ki-auslesen)

A fictional bakery receives delivery notes as PDFs. An S3 upload triggers a Lambda function that sends the PDF to Claude Haiku 5.5 via the Amazon Bedrock Converse API, enforces a JSON Schema with structured outputs, validates the result with Zod and business checks, and stores it in DynamoDB with the status `ERKANNT` (recognized), `PRUEFEN` (review) or `ABGELEHNT` (rejected).

## Files

| File | Purpose |
| --- | --- |
| `src/beleg-schema.ts` | JSON Schema for Bedrock structured outputs and the stricter Zod schema |
| `src/beleg-auslesen.ts` | Converse API call with the PDF as a document block |
| `src/beleg-pruefen.ts` | Business plausibility checks (line totals, total amount, date, currency) |
| `src/handler.ts` | Lambda handler for S3 events with idempotent DynamoDB write |
| `serverless.yml` | Serverless Framework v4: bucket, function, table, failure queue, IAM |
| `test/*.test.ts` | Vitest tests that run without AWS access |

## Run

```bash
npm install
npx tsc --noEmit
npx vitest run
serverless deploy --stage dev
```

Then upload a PDF to `s3://backstube-belege-<account-id>-dev/eingang/` and read the item from the table `backstube-belege-dev`.

Make sure Claude Haiku 5.5 is enabled in Amazon Bedrock for your account and that the EU inference profile `eu.anthropic.claude-haiku-5-5` is available from your Region.

## Tested with

Node.js 22/24, TypeScript 7.1.2, Vitest 5.1.2, Zod 4.6.7, AWS SDK for JavaScript 3.1197.0. Deployment to AWS was not part of the automated check.
