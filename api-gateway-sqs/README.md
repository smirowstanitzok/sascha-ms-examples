# API Gateway SQS integration: buffer requests without Lambda

Example code for the article
[API Gateway SQS integration](https://sascha-ms.de/en/api-gateway-sqs-integration) (English) /
[API Gateway SQS Integration: Anfragen ohne Lambda puffern](https://sascha-ms.de/2026/5193-api-gateway-sqs-integration) (German).

A REST API in Amazon API Gateway validates registrations for a fictional club run and writes them
directly into an SQS queue (no Lambda in between). A Lambda worker stores them idempotently in DynamoDB.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Queue, DLQ, table, IAM role, REST API with validation, VTL mapping and status codes |
| `src/registration.ts` | Parses and checks a message from the queue |
| `src/worker.ts` | SQS handler with partial batch responses |
| `src/save.ts` | Idempotent `PutItem` with a condition |
| `src/handler.ts` | Wires the worker to DynamoDB |
| `test/vtl.test.ts` | Renders the VTL templates from `serverless.yml` with velocityjs |
| `test/worker.test.ts` | Unit tests for the worker |

## Run

```bash
npm install
npx tsc --noEmit
npx vitest run
serverless deploy --stage dev
```

Tested with Node.js 22, TypeScript 7.0.2, Vitest 5.1.2, velocityjs 2.1.7 and yaml 2.9.1.
Deployment needs Serverless Framework v4 and AWS credentials (not tested in CI).
