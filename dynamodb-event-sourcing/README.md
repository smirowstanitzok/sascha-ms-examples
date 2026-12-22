# Event sourcing with DynamoDB: an event store on Lambda

Example code for the article:

- English: [Event Sourcing with DynamoDB: Build an Event Store on Lambda](https://sascha-ms.de/en/event-sourcing-dynamodb)
- German: [Event Sourcing mit DynamoDB: Event Store mit Lambda bauen](https://sascha-ms.de/2026/6411-event-sourcing-dynamodb)

A fictional bike rental shop stores every change to a bike as an immutable event in DynamoDB (`streamId` as partition key, `version` as sort key). A command Lambda behind an HTTP API loads the history, decides with pure domain functions and appends new events with `attribute_not_exists(version)` for optimistic concurrency. A projection Lambda on the DynamoDB stream keeps the `BikeStatus` read table up to date and catches up on duplicates and gaps by reading the event store itself.

## Files

| File | Purpose |
| --- | --- |
| `src/domain/bike.ts` | Pure domain logic: `decide` (check commands) and `evolve` / `replay` (build state) |
| `src/event-store.ts` | `loadEvents()` with pagination and `appendEvents()` with conditional writes |
| `src/handlers/command.ts` | Lambda handler for `POST /bikes/{bikeId}/{action}` with retry on conflicts |
| `src/handlers/projection.ts` | DynamoDB stream handler that maintains the read model |
| `lib/bike-rental-stack.ts` | AWS CDK stack: two tables, two Lambdas (Node.js 22, ARM), HTTP API, DLQ |
| `bin/app.ts` | CDK app entry point |
| `scripts/rebuild-view.ts` | Rebuilds the read table from the full event history |
| `test/bike.test.ts` | Tests for the domain logic (Vitest) |

## Run

```bash
npm install
npm run typecheck
npm test          # 5 tests, no AWS credentials needed
npx cdk synth
npx cdk deploy    # needs AWS credentials and a bootstrapped account
npx cdk destroy   # the event table is kept on purpose (RemovalPolicy.RETAIN)
```

After `cdk destroy`, delete the retained `BikeEvents` table manually if you no longer need it.

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.279.0, AWS SDK for JavaScript v3.1195, Vitest 3.2.
