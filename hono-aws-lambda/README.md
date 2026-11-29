# Hono on AWS Lambda: REST API with the Serverless Framework

Example code for the article:

- English: [Hono on AWS Lambda: REST API with Serverless Framework](https://sascha-ms.de/en/hono-aws-lambda-serverless-framework)
- German: [Hono auf AWS Lambda: REST-API mit Serverless Framework](https://sascha-ms.de/2026/4361-hono-aws-lambda)

A small library API (fictional) running as a single Lambda function ("Lambdalith") behind an API Gateway HTTP API. Hono handles routing, Zod validation and error handling. The Lambda adapter comes from the standalone package `@hono/aws-lambda`.

## Files

| File | Purpose |
| --- | --- |
| `src/books.ts` | In-memory demo data and data access |
| `src/app.ts` | Hono app with routes, validation and error handling |
| `src/handler.ts` | Lambda handler via `@hono/aws-lambda` |
| `src/app.test.ts` | Route tests with `app.request()` |
| `src/handler.test.ts` | Handler test with an HTTP API event (payload format 2.0) |
| `serverless.yml` | Serverless Framework v4 service (built-in esbuild, `httpApi: '*'`) |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy (requires an AWS account and Serverless Framework v4):

```bash
npx serverless deploy
npx serverless remove   # clean up
```

## Tested with

Node.js 22, hono 4.13.23, @hono/aws-lambda 1.0.2, @hono/zod-validator 0.9.1, zod 4.6.7, TypeScript 7.0.2, Vitest 5.1.2. Lambda runtime `nodejs24.x`. The deployment itself was not run as part of the automated check.
