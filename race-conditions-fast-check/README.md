# Test race conditions with fast-check in TypeScript

Example code for the article:

- English: [Test Race Conditions with fast-check in TypeScript](https://sascha-ms.de/en/test-race-conditions-fast-check)
- German: [Race Conditions testen mit fast-check in TypeScript](https://sascha-ms.de/2026/7035-race-conditions-testen)

A seat reservation service for a fictional concert club ticket shop (`SeatReservations`) is tested with `fc.scheduler()`. A small wrapper (`scheduledStore`) puts a gate in front of every store access, so fast-check decides in which order the "database" sees the requests. The DynamoDB store uses condition expressions to prevent both race conditions.

## Files

| File | Purpose |
| --- | --- |
| `src/seat-store.ts` | `SeatStore` interface, `Seat` type and `ConflictError` |
| `src/in-memory-seat-store.ts` | In-memory fake with the same version rules as DynamoDB |
| `src/reservations-naive.ts` | First version with both race conditions (check-then-act) |
| `src/reservations-half-fixed.ts` | Second version: conditional reserve, unconditional release |
| `src/reservations.ts` | Final version: both writes bound to the version that was read |
| `src/dynamodb-seat-store.ts` | DynamoDB store with `ConditionExpression` and `ConsistentRead` |
| `src/handler.ts` | Lambda handlers for HTTP API (`reserve`, `release`) |
| `serverless.yml` | Serverless Framework v4: DynamoDB table, two functions, HTTP API |
| `test/scheduled-store.ts` | Gate in front of every store access, controlled by the scheduler |
| `test/reservations.race.test.ts` | Two concurrent reservations + wide net with random requests |
| `test/retry.race.test.ts` | Targeted scenario: duplicate cancellation and a new reservation |
| `test/reservations.examples.test.ts` | Example tests without a scheduler (they pass even for the buggy versions) |

## Run

```bash
npm install
npm run typecheck
npm test
```

To watch fast-check find the bugs, change the import in the test files from `../src/reservations.js` to `../src/reservations-naive.js` (both bugs) or `../src/reservations-half-fixed.js` (only the cancellation bug) and run `npm test` again.

## Deploy (optional)

```bash
serverless deploy --stage dev
serverless remove --stage dev
```

Tested with Node.js 22, fast-check 5.0.1, @fast-check/vitest 0.6.2, Vitest 5.1.2 and TypeScript 7.1.2.
