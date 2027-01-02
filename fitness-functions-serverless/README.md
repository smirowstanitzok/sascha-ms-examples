# Fitness functions for a Serverless project

Example code for the article **“Fitness functions: check architecture rules automatically”**

- English: https://sascha-ms.de/en/fitness-functions-architecture-rules
- German: https://sascha-ms.de/2027/7633-fitness-functions-architektur

A fictional city library with three Lambda functions (Serverless Framework) and a set of fitness functions written as Vitest tests. They run locally, no AWS account needed.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Functions, SQS queue with DLQ, DynamoDB table, p95 latency alarm |
| `src/domain/fees.ts` | Pure domain logic (late fees) |
| `src/handlers/*.ts` | Lambda handlers |
| `fitness/serverless-config.ts` | Reads `serverless.yml` including CloudFormation short forms |
| `fitness/config.fitness.test.ts` | Rules for timeouts, log retention, DLQ, visibility timeout |
| `fitness/bundle.fitness.test.ts` | Bundle size budgets, no AWS SDK v2, domain layer rules (esbuild metafile) |
| `ci-example.yml` | Example GitHub Actions workflow (copy to `.github/workflows/`) |

## Run

```bash
npm install
npm run typecheck
npm run fitness
```

Expected result: 18 passing tests.

Tested with Node.js 22, TypeScript 5.9, Vitest 5.1, esbuild 0.28 and yaml 2.9.
