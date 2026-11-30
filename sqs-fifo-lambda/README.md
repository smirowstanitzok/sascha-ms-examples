# SQS FIFO with Lambda: ordering per message group

Example code for the article **[SQS FIFO with Lambda: ordering per message group](https://sascha-ms.de/en/sqs-fifo-with-lambda)**
(German version: [SQS FIFO mit Lambda: Reihenfolge pro Message Group](https://sascha-ms.de/2026/4517-sqs-fifo-mit-lambda)).

A fictional bike rental sends events per bike to an SQS FIFO queue. A Lambda function processes them in order per message group,
stops only the affected group after a failure (partial batch response) and checks a running sequence number per bike in DynamoDB.

## Files

| File | Purpose |
| --- | --- |
| `bin/app.ts` | CDK app entry point |
| `lib/bike-events-stack.ts` | FIFO queue, FIFO DLQ, DynamoDB table, Lambda consumer, DLQ alarm |
| `src/bike-event.ts` | Event model and validation |
| `src/fifo-batch.ts` | FIFO-safe partial batch response helper |
| `src/bike-status.ts` | State transitions and sequence check |
| `src/dynamo-store.ts` | DynamoDB store with optimistic locking |
| `src/handler.ts` | Lambda handler |
| `scripts/publish-events.ts` | Sends sample events to the queue |
| `test/*.test.ts` | Vitest unit tests |

## Run

```bash
npm install
npx tsc --noEmit
npx vitest run
npx cdk synth --quiet
npx cdk deploy
export QUEUE_URL=$(aws cloudformation describe-stacks --stack-name BikeEventsFifoStack \
  --query "Stacks[0].Outputs[?OutputKey=='QueueUrl'].OutputValue" --output text)
npm run publish-events
npx cdk destroy
```

Tested with Node.js 22.23, TypeScript 7.0.2, Vitest 5.1.2, aws-cdk-lib 2.278.0 and AWS CDK CLI 2.1149.0 (7 tests, `cdk synth`).
