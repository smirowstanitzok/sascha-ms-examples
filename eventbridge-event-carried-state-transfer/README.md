# Event-carried state transfer with EventBridge and Lambda

Example code for the article **[Event-Carried State Transfer with EventBridge and Lambda](https://sascha-ms.de/en/event-carried-state-transfer-eventbridge)** (German version: [Event-Carried State Transfer mit EventBridge und Lambda](https://sascha-ms.de/2026/6928-event-carried-state-transfer)).

A fictional ticket shop: the catalog service publishes the complete state of a concert as a `ConcertUpdated` event (via DynamoDB Streams and a publisher Lambda). The booking service keeps a local copy and only overwrites it when the event carries a higher version, so duplicates and late events are ignored.

## Files

| File | Purpose |
| --- | --- |
| `src/concert-event.ts` | Event contract and validation |
| `src/publisher.ts` | DynamoDB stream → EventBridge publisher |
| `src/copy-store.ts` | Conditional write: only newer versions |
| `src/update-copy.ts` | Lambda behind the EventBridge rule |
| `src/check-booking.ts` | Booking check that reads only the local copy |
| `lib/ticketshop-stack.ts` | AWS CDK stack (bus, tables, Lambdas, DLQs, archive) |
| `bin/app.ts` | CDK app |
| `test/*.test.ts` | Tests with the Node.js test runner |

## Run

```bash
npm install
npx tsc --noEmit
npm test
npx cdk synth --quiet
# with AWS credentials:
npx cdk deploy
```

Expected: 10 passing tests, and a synthesized template in `cdk.out`.

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.279, AWS SDK for JavaScript v3.

Deploying creates billable resources (EventBridge archive, DynamoDB tables, Lambda, SQS). Run `npx cdk destroy` when you are done.
