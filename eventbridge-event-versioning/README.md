# Event versioning with Amazon EventBridge

Example code for the article
[Event versioning with EventBridge: evolve schemas safely](https://sascha-ms.de/en/event-versioning-eventbridge)
(German version: [Events versionieren: Schema-Änderungen mit EventBridge](https://sascha-ms.de/2026/4875-events-versionieren-eventbridge)).

A fictional bookstore publishes `OrderPlaced`. Version 2 changes the shape of the event
(breaking change). The shipping consumer reads version 1 and 2, lifts old events with an
upcaster, and a schema check stops breaking changes in CI.

## Files

| File | Purpose |
| --- | --- |
| `src/order-placed.ts` | Zod schemas v1/v2, upcaster, `readOrderPlaced()` |
| `src/publish-order.ts` | Producer Lambda, publishes v2 via `PutEvents` |
| `src/shipping.ts` | Consumer Lambda, handles every known version |
| `src/schema-compat.ts` | Compares two JSON Schemas from the consumer's point of view |
| `scripts/schema-check.ts` | CI check against `schemas/order-placed.v2.json` |
| `test/order-placed.test.ts` | Vitest tests for upcaster, contract and schema check |
| `lib/bookstore-events-stack.ts`, `bin/app.ts` | AWS CDK stack: bus, schema registry, functions, failure queue, archive |
| `checkout.json`, `entries-v1.json` | Sample payloads for trying it out |

## Run

```bash
npm install
npm run typecheck
npm test
npm run schema:check
npm run synth
```

Deploy (needs AWS credentials and `cdk bootstrap`):

```bash
npx cdk deploy
aws lambda invoke --function-name <PublishOrderFunction> \
  --cli-binary-format raw-in-base64-out --payload file://checkout.json out.json
aws events put-events --entries file://entries-v1.json
```

## Tested with

Node.js 22, TypeScript 7.0.2, Zod 4.6.7, Vitest 5.1.2, aws-cdk-lib 2.278.0 (December 2026).
`cdk synth` was tested; the deployment itself was not part of the test.
