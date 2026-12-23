# Event sourcing snapshots in DynamoDB with Lambda

Example code for the article:

- English: [Event Sourcing Snapshots in DynamoDB with Lambda](https://sascha-ms.de/en/event-sourcing-snapshots-dynamodb)
- German: [Event Sourcing Snapshots mit DynamoDB und Lambda](https://sascha-ms.de/2026/6505-event-sourcing-snapshots)

This builds on [`dynamodb-event-sourcing`](../dynamodb-event-sourcing). A fictional bike rental shop keeps every change to a bike as an immutable event. A separate snapshot table stores the latest computed state per stream together with its version and a state schema number. The command Lambda loads the snapshot first and then only queries the events after it. Every 100 events it writes a new snapshot (best effort, with a condition that never moves a snapshot backwards). Infrastructure is deployed with the Serverless Framework v4.

## Files

| File | Purpose |
| --- | --- |
| `src/domain/bike.ts` | Pure domain logic: `decide`, `evolve` and `replay` (unchanged from the previous part) |
| `src/event-store.ts` | `loadEvents()` with pagination and `appendEvents()` with conditional writes (unchanged) |
| `src/snapshot-store.ts` | `getSnapshot()` and `saveSnapshot()` with a forward-only condition |
| `src/aggregate.ts` | `loadBike()` (snapshot + remaining events), `shouldSnapshot()`, `STATE_SCHEMA` |
| `src/handlers/command.ts` | HTTP API handler: load, decide, append with `loaded.version`, write snapshot every 100 events |
| `src/handlers/projection.ts` | DynamoDB stream handler for the read model (unchanged) |
| `serverless.yml` | Serverless Framework v4: event, snapshot and read model tables, two functions, DLQ |
| `scripts/read-units.ts` | Estimates read request units for a full replay vs. a snapshot |
| `test/aggregate.test.ts` | Tests for loading with snapshots (Vitest, no AWS needed) |
| `test/bike.test.ts` | Tests for the domain logic |

## Run

```bash
npm install
npm run typecheck
npm test                 # 10 tests, no AWS credentials needed
npm run read-units       # read units: full replay vs. snapshot
serverless deploy --stage dev
serverless remove --stage dev   # the event table is kept on purpose (DeletionPolicy: Retain)
```

After `serverless remove`, delete the retained `bike-events-dev` table manually if you no longer need it.

## Tested with

Node.js 22, TypeScript 5.9, Vitest 3.2, AWS SDK for JavaScript v3.1195. The `serverless.yml` resources were validated with cfn-lint; no real deployment was made.
