# S3 Intelligent-Tiering as default storage class

Example code for the article **S3 Intelligent-Tiering as default storage class**:

- English: https://sascha-ms.de/en/s3-intelligent-tiering-default
- German: https://sascha-ms.de/2026/4609-s3-intelligent-tiering-standard

All examples use a made-up bike rental shop.

## Files

| File | What it does |
| --- | --- |
| `src/break-even.ts` | Rough monthly cost estimate: S3 Standard vs. S3 Intelligent-Tiering |
| `src/break-even.test.ts` | Tests for the estimate (Node.js test runner) |
| `src/print-examples.ts` | Prints the four example buckets from the article |
| `src/handler.ts` | Lambda function that stores a damage photo without a storage class |
| `serverless.yml` | Serverless Framework v4 project with `DefaultStorageClass: INTELLIGENT_TIERING` |
| `cdk/lib/photo-storage-stack.ts` | AWS CDK stack: bucket default via property override plus lifecycle rule for existing objects |
| `cdk/bin/app.ts` | CDK app entry point |
| `scripts/audit-buckets.ts` | Lists all buckets with their default storage class, `--apply` switches them |

## Run

Requires Node.js 22.18 or newer (runs TypeScript directly).

```bash
npm install
npm run typecheck
npm test
npm run examples
npx cdk synth
node scripts/audit-buckets.ts                # dry run
node scripts/audit-buckets.ts --prefix bike-rental- --apply
npx serverless deploy                        # Serverless Framework v4
```

Prices in `src/break-even.ts`: US East (N. Virginia), first 50 TB tier, as of 2026-12-01.

Tested with Node.js 22.23, TypeScript 5.9, aws-cdk-lib 2.278.0, @aws-sdk/client-s3 3.1182.0.
