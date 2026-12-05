# Consumer-driven contract tests for events

Example code for the article **Consumer-Driven Contract Tests for Events with TypeScript**:

- English: https://sascha-ms.de/en/consumer-driven-contract-tests-events
- German: https://sascha-ms.de/2026/5004-contract-tests-fuer-events

A fictional bookshop publishes the `OrderPlaced` event. Two consumers (shipping and invoicing) keep their expectations as JSON Schema in `contracts/`. The producer's tests build real events and validate them against every contract.

## Files

| Path | Purpose |
| --- | --- |
| `src/order-events.ts` | Pure function that builds the `OrderPlaced` detail |
| `src/publish-order-placed.ts` | Lambda handler that publishes the event to EventBridge |
| `consumers/shipping/handle-order-placed.ts` | Shipping consumer (reads only its contract fields) |
| `contracts/<consumer>/order-placed.schema.json` | Consumer contracts (JSON Schema, tolerant reader) |
| `contracts/<consumer>/examples/*.json` | Example events per consumer |
| `test/contracts.ts` | Loads and compiles all contracts with Ajv |
| `test/consumer-contracts.test.ts` | Producer verification against all contracts |
| `test/shipping-consumer.test.ts` | Consumer-side test of its own examples |
| `events/order-input.json` | Sample input for `serverless invoke` |
| `serverless.yml` | Optional deployment with Serverless Framework v4 |
| `docs/ci-example.yml` | GitHub Actions workflow to copy to `.github/workflows/` |
| `docs/CODEOWNERS.example` | Contract ownership per team |

## Run

```bash
npm install
npm run typecheck
npm test
```

Optional deployment (needs AWS credentials):

```bash
npx serverless deploy
npx serverless invoke -f publishOrderPlaced --path events/order-input.json
```

Tested with Node.js 22, TypeScript 7.0.2, Vitest 5.1.2, Ajv 8.20.0 and ajv-formats 3.0.1 (December 2026).
