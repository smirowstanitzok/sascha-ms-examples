# State machine in TypeScript without a library

Example code for the article **[State machine in TypeScript without a library](https://sascha-ms.de/en/state-machine-typescript)** · German version: [Zustandsautomat in TypeScript ohne Bibliothek bauen](https://sascha-ms.de/2026/4967-zustandsautomat-typescript)

A bakery pre-order modelled as a type-safe state machine: states and events as discriminated unions, a transition table checked with `satisfies`, optimistic locking in DynamoDB with a version field, and an HTTP API on AWS Lambda deployed with the Serverless Framework.

## Files

| File | Purpose |
| --- | --- |
| `src/order-machine.ts` | States, events, transition table, `transition()`, `allowedEvents()`, `toMermaid()` |
| `src/order-store.ts` | DynamoDB store with conditional writes (optimistic locking) |
| `src/apply-event.ts` | Read → check transition → conditional write, with retry on conflicts |
| `src/parse-event.ts` | Validates the request body at the system boundary |
| `src/handler.ts` | Lambda handler for `POST /orders`, `GET /orders/{orderId}`, `POST /orders/{orderId}/events` |
| `src/print-diagram.ts` | Prints the Mermaid state diagram generated from the table |
| `test/*.test.ts` | Tests with the Node.js test runner, including the conflict case |
| `serverless.yml` | DynamoDB table, Lambda function and HTTP API routes |

## Run locally

```bash
npm install
npm run typecheck
npm test
npm run diagram
```

## Deploy

```bash
serverless deploy --stage dev
# clean up afterwards
serverless remove --stage dev
```

The example API has no authentication. Add a JWT authorizer before using it for anything real.

## Tested with

- Node.js 22 and 24
- TypeScript 7.0
- AWS SDK for JavaScript v3 (3.1184)
- tsx 4.23
- Serverless Framework v4 (runtime `nodejs24.x`, `arm64`)
