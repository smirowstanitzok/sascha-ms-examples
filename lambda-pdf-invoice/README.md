# Generate PDF with Lambda: invoices in TypeScript

Example code for the article [Generate PDF with Lambda: invoices in TypeScript](https://sascha-ms.de/en/generate-pdf-lambda) (German original: [PDF mit Lambda erzeugen: Rechnungen in TypeScript](https://sascha-ms.de/2026/5462-pdf-mit-lambda-erzeugen)).

A small invoice service for a fictional bakery: an IAM-protected HTTP API receives invoice data, a Lambda function draws the PDF with [pdf-lib](https://github.com/Hopding/pdf-lib), stores it exactly once in a private S3 bucket (conditional write with `If-None-Match: *`) and returns a short-lived presigned URL.

## Files

| File | Purpose |
| --- | --- |
| `src/invoice.ts` | Invoice types, validation, totals in whole cents |
| `src/render-pdf.ts` | Draws the A4 invoice with pdf-lib, page breaks, WinAnsi-safe text |
| `src/handler.ts` | Lambda handler: validate, store once in S3, presigned download URL |
| `scripts/render-local.ts` | Writes a sample `invoice.pdf` locally |
| `test/invoice.test.ts` | Vitest tests for totals, validation and the PDF |
| `serverless.yml` | Serverless Framework v4: function, HTTP API with IAM auth, S3 bucket |
| `event.json` | Sample request body |

## Run locally

```bash
npm install
npm run typecheck
npm test
npm run render
```

## Deploy

```bash
serverless deploy
```

Call the endpoint with a SigV4-signed request, for example with `curl --aws-sigv4` (see the article).

## Tested with

Node.js 22, TypeScript 7.0, pdf-lib 1.17.1, AWS SDK for JavaScript v3, Vitest 5, runtime `nodejs24.x` in `serverless.yml`.
