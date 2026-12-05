# Load shedding with Lambda

Example code for the article **“Load shedding with Lambda: reject overload on purpose”**:

- English: https://sascha-ms.de/en/load-shedding-lambda
- German: https://sascha-ms.de/2026/5016-load-shedding-mit-lambda

A fictional ticket shop backend (AWS Lambda + API Gateway REST API) protects a ticketing system with limited capacity in three layers:

1. API Gateway throttling for the stage and per method (`serverless-api-gateway-throttling`)
2. Reserved concurrency as a hard upper bound
3. A small load shedder in the handler that rejects requests by priority (`critical`, `high`, `low`) and by time budget, answering with `503` and `Retry-After`

## Files

| File | Purpose |
| --- | --- |
| `src/shedder.ts` | Load shedder: EWMA of dependency latency, pressure, priorities, probes |
| `src/priority.ts` | Route classification and time budget from header and Lambda remaining time |
| `src/handler.ts` | Lambda handler with EMF metric `ShedRequests` and timeout via `AbortSignal` |
| `serverless.yml` | Serverless Framework v3 config with throttling and reserved concurrency |
| `test/*.test.ts` | Vitest tests for shedder and handler |

## Run

```bash
npm install
npm run typecheck
npm test
npx serverless package   # creates the CloudFormation template in .serverless/
npx serverless deploy --stage test   # needs AWS credentials
```

Set `INVENTORY_URL` in `serverless.yml` to your own ticketing system or a test stub before deploying.

## Tested with

Node.js 22, TypeScript 5.9, Vitest 5.1, Serverless Framework 3.40, serverless-esbuild 1.60, serverless-api-gateway-throttling 2.0.3 (December 2026). Serverless Framework v3 prints a schema warning for `nodejs22.x`; Lambda supports the runtime.
