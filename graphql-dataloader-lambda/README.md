# GraphQL in AWS Lambda without the N+1 problem: DataLoader + DynamoDB

Example code for the article **DataLoader in Lambda: Fix the GraphQL N+1 Problem**

- English: https://sascha-ms.de/en/dataloader-lambda-graphql-n-plus-1
- German: https://sascha-ms.de/2026/6380-dataloader-in-lambda

A small GraphQL API for a fictional city library (books, members, loans) running in one Lambda function behind an HTTP API. Resolvers load books and members through per-request DataLoaders, which bundle all loads of one tick into a single DynamoDB `BatchGetItem` (max. 100 keys, `UnprocessedKeys` retried with exponential backoff).

## Files

| File | Purpose |
| --- | --- |
| `src/model.ts` | Types for books, members, loans and table names |
| `src/batch-get.ts` | `BatchGetItem` wrapper: chunks of 100, retries `UnprocessedKeys` |
| `src/loaders.ts` | `createLoaders()` – DataLoaders, created per request |
| `src/naive-loaders.ts` | One `GetItem` per field – only for the comparison test |
| `src/schema.ts` | GraphQL schema built with `graphql-js` |
| `src/handler.ts` | Lambda handler for API Gateway HTTP API |
| `serverless.yml` | Serverless Framework v4: function, HTTP API, three DynamoDB tables, IAM |
| `scripts/seed.mts` | Writes sample data into the three tables |
| `test/fake-client.ts` | In-memory DynamoDB stand-in that counts calls |
| `test/n-plus-one.test.ts` | Vitest: 41 calls without DataLoader vs. 3 with DataLoader |

## Run the tests (no AWS account needed)

```bash
npm install
npm test
npm run typecheck
```

## Deploy

```bash
serverless deploy
serverless info --verbose
export BOOKS_TABLE=... MEMBERS_TABLE=... LOANS_TABLE=...
node scripts/seed.mts
curl -s -X POST "https://<api-id>.execute-api.eu-central-1.amazonaws.com/graphql" \
  -H "content-type: application/json" \
  -d '{"query":"{ loansByBranch(branchId: \"north\") { loanId book { title } member { name } } }"}'
```

Remove everything again with `serverless remove`.

## Tested with

Node.js 22.24, graphql 17.1.0, dataloader 2.2.3, AWS SDK v3.1195.0, TypeScript 7.1.2, Vitest 5.1.2, Serverless Framework v4 (runtime `nodejs24.x`).
