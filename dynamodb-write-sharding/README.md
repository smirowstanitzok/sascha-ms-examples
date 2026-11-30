# DynamoDB write sharding: avoid hot partitions

Live voting API for a fictional band contest. Each band's vote counter is spread across several
DynamoDB items (shards) so that a single hot key never hits the per-partition limit of
1,000 write units per second. The read path fetches all shards with `BatchGetItem` and adds them up.

- Article (English): https://sascha-ms.de/en/dynamodb-write-sharding
- Artikel (Deutsch): https://sascha-ms.de/2026/4439-dynamodb-write-sharding

## Files

| File | Purpose |
| --- | --- |
| `src/sharding.ts` | Pure helpers: shard count, random and calculated suffix, keys, sum |
| `src/vote.ts` | `POST /contests/{contestId}/votes` – one vote per voter (transaction) and counter increment on a random shard |
| `src/results.ts` | `GET /contests/{contestId}/bands/{bandId}/votes` – reads all shards, retries unprocessed keys, short cache |
| `serverless.yml` | Serverless Framework v4: HTTP API, two functions, DynamoDB table with Contributor Insights (`THROTTLED_KEYS`) |
| `test/*.test.ts` | 11 tests with `node:test`, DynamoDB mocked via `aws-sdk-client-mock` |

## Run

```bash
npm install
npx tsc --noEmit
npm test
npx serverless deploy
```

Expected test output: `pass 11`, `fail 0`.

Raise `READ_SHARDS` before `WRITE_SHARDS` when you add shards, and never lower `READ_SHARDS`
below the highest write value you have ever used.

## Tested with

Node.js 22 (tests) / `nodejs24.x` (Lambda runtime), TypeScript 7.0, AWS SDK for JavaScript v3 (3.1181),
aws-sdk-client-mock 4.1, Serverless Framework v4. Deployment itself was not executed for this example.
