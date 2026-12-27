# OpenTelemetry SQS Tracing: Trace Context Across Queues

Example code for the article
[OpenTelemetry SQS Tracing: Trace Context Across Queues](https://sascha-ms.de/en/opentelemetry-sqs-tracing)
(German version: [OpenTelemetry SQS: Trace-Kontext über Queues weitergeben](https://sascha-ms.de/2026/6894-opentelemetry-sqs)).

A small fictional ticket shop passes the OpenTelemetry trace context from an API
through Amazon SQS and Amazon EventBridge. Every SQS message is processed in its own
CONSUMER span with a span link back to the producer, and partial batch failures
return only the failed messages to the queue.

## Files

| File | Purpose |
| --- | --- |
| `src/trace-context.ts` | Extract the producer context from SQS records (message attributes, fallback `AWSTraceHeader`), per-message spans with links, attribute budget check, EventBridge helpers |
| `src/place-order.ts` | Producer: HTTP API handler that sends orders to SQS |
| `src/issue-tickets.ts` | Consumer: SQS batch handler with `batchItemFailures`, DynamoDB and EventBridge |
| `src/send-confirmation.ts` | EventBridge target that links back via `traceContext` in `detail` |
| `test/trace-context.test.ts` | Vitest tests with an in-memory span exporter and W3C + X-Ray propagators |
| `serverless.yml` | Deployment with Serverless Framework v4 and the AWS Lambda Layer for OpenTelemetry |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy with the Serverless Framework:

```bash
npx serverless deploy --stage dev
```

Before deploying, look up the current layer ARN for your Region in the
[ADOT Lambda docs](https://aws-otel.github.io/docs/getting-started/lambda) and pin
`@opentelemetry/api` to a version that is not newer than the one inside the layer.

## Tested with

- Node.js 22
- TypeScript 5.9
- @opentelemetry/api 1.9, @opentelemetry/sdk-trace-node 2.12
- Vitest 3.2
