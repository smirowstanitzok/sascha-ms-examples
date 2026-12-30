# UUIDv7 vs ULID: sortable IDs for DynamoDB

Example code for the article **UUIDv7 vs ULID: Sortable IDs for DynamoDB in TypeScript**

- English: https://sascha-ms.de/en/uuidv7-vs-ulid-dynamodb
- German: https://sascha-ms.de/2026/7176-uuidv7-vs-ulid

A small Lambda API for a fictional city library. Every loan gets a UUIDv7 as its sort key (`LOAN#<uuidv7>`), all loans of a reader live in one DynamoDB item collection (`READER#<id>`), and a time range is queried with `BETWEEN` on two calculated boundary IDs, without any date attribute.

## Files

| File | Purpose |
| --- | --- |
| `src/ids.ts` | Create UUIDv7 and ULID values, read the timestamp back, calculate time range bounds |
| `src/ids.test.ts` | Tests with byte-wise comparison like DynamoDB, RFC 9562 test vector, case pitfall |
| `src/handler.ts` | Lambda handler: `POST` creates a loan, `GET` lists loans in a time range, newest first |
| `lib/library-stack.ts` | AWS CDK stack: DynamoDB table (on-demand), Lambda on arm64, HTTP API |
| `bin/app.ts` | CDK app entry point |

## Run

```bash
npm install
npm test          # 7 tests, no AWS account needed
npm run typecheck
npx cdk synth
npx cdk deploy    # needs AWS credentials and a bootstrapped account
```

Then try it:

```bash
API=<ApiUrl from the deploy output>
curl -s -X POST "$API/readers/lea-42/loans" -H "content-type: application/json" -d '{"bookTitle":"Momo"}'
curl -s "$API/readers/lea-42/loans?from=2026-12-01&to=2026-12-31"
```

The API has no authentication, it is for demonstration only. Remove everything with `npx cdk destroy`.

## Tested with

Node.js 22, TypeScript 7.1, uuid 14.0.3, ulid 3.0.2, aws-cdk-lib 2.280.0 (`cdk synth`, not deployed).
