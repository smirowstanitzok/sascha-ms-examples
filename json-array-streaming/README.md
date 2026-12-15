# Stream large JSON files in AWS Lambda with Node.js

Example code for the article:

- English: https://sascha-ms.de/en/stream-large-json-files-lambda
- German: https://sascha-ms.de/2026/5777-grosse-json-dateien-streamen

A fictional ticket shop receives a nightly export from a sales partner: one JSON object with some metadata and an `orders` array with hundreds of thousands of entries. A Lambda function reads the file from S3 with the streaming parser [stream-json](https://github.com/uhop/stream-json), processes the orders in batches of 25 with backpressure and writes a small summary report back to S3. Nothing is loaded into memory as a whole.

## Files

| File | Purpose |
| --- | --- |
| `src/orders.ts` | `readOrders` (parser → `pick('orders')` → `streamArray`), `isOrder` type guard, `inBatches` helper |
| `src/summarize.ts` | Sums tickets and revenue per event, counts invalid entries, optional `onBatch` callback |
| `src/handler.ts` | Lambda handler: S3 event → `GetObjectCommand` body stream → summary → `reports/*.summary.json` |
| `test/summarize.test.ts` | Tests with `node:test` (JSON delivered in 7-character chunks) |
| `scripts/generate-export.ts` | Generates a test export with any number of fictional orders |
| `scripts/measure.ts` | Compares peak memory and runtime: buffered `JSON.parse` vs. streamed |
| `lib/json-import-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK: private bucket, `NodejsFunction` (Node.js 24, ARM, 512 MB), S3 trigger on `incoming/*.json` |

## Run

```bash
npm install
npm run typecheck
npm test

# Compare memory locally (no AWS needed)
npm run generate
npm run measure:buffered
npm run measure:streamed

# Synthesize and deploy
npx cdk synth
npx cdk deploy
aws s3 cp export.json s3://<your-bucket>/incoming/2026-12-01.json
aws s3 cp s3://<your-bucket>/reports/2026-12-01.summary.json -

# Clean up
npx cdk destroy
```

Local measurement (Node.js 22, 107 MB export with 500,000 orders): buffered about 443 MB peak RSS in 1.2 s, streamed with `streamValues: false` about 117 MB in 5.4 s.

## Tested with

Node.js 22.23, TypeScript 7.0.2, stream-json 3.9.0, stream-chain 4.4.2, AWS CDK 2.279.0 (CLI 2.1150.0). The `.ts` files run directly with Node.js type stripping (Node.js 22.18 or newer).
