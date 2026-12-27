# Lambda OpenTelemetry: Replace the X-Ray SDK in Node.js

Example code for the article
[Lambda OpenTelemetry: Replace the X-Ray SDK in Node.js](https://sascha-ms.de/en/lambda-opentelemetry-replace-xray-sdk)
(German version: [Lambda OpenTelemetry: X-Ray SDK in Node.js ablösen](https://sascha-ms.de/2026/6880-lambda-opentelemetry)).

A small loan API for a fictional city library is migrated from the AWS X-Ray SDK
to OpenTelemetry using the AWS Lambda Layer for OpenTelemetry (ADOT).

## Files

| File | Purpose |
| --- | --- |
| `src/before/borrow-book-xray.ts` | The old handler with the X-Ray SDK, for comparison only |
| `src/tracing.ts` | `withSpan` and `markAsAnnotations` helpers based on `@opentelemetry/api` |
| `src/borrow-book.ts` | The migrated handler (API Gateway HTTP API, DynamoDB, external member API) |
| `test/tracing.test.ts` | Vitest tests with an in-memory span exporter |
| `serverless.yml` | Deployment with Serverless Framework v4 |
| `cdk/loans-stack.ts`, `cdk/app.ts` | The same deployment with AWS CDK v2 |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy with the Serverless Framework:

```bash
npx serverless deploy
```

Or with AWS CDK:

```bash
npx cdk synth
npx cdk deploy
```

Before deploying, look up the current layer ARN for your Region in the
[ADOT Lambda docs](https://aws-otel.github.io/docs/getting-started/lambda) and pin
`@opentelemetry/api` to a version that is not newer than the one inside the layer.

## Tested with

- Node.js 22
- TypeScript 5.9
- aws-cdk-lib 2.279
- @opentelemetry/api 1.9
- Vitest 3.2
