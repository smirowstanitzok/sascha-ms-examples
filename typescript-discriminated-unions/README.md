# TypeScript discriminated unions: type-safe Lambda events

Example code for the article:

- English: [TypeScript Discriminated Unions: Type-Safe Lambda Events](https://sascha-ms.de/en/typescript-discriminated-unions)
- German: [TypeScript Discriminated Unions: Events sicher verarbeiten](https://sascha-ms.de/2026/4851-typescript-discriminated-unions)

A Lambda function on a custom EventBridge bus processes three bike rental events (`RentalStarted`, `RentalEnded`, `BikeDamaged`). The events are modeled as a discriminated union, validated with `z.discriminatedUnion` and handled in an exhaustive `switch` with `assertNever`.

## Files

| File | Purpose |
| --- | --- |
| `src/rental.ts` | Rental state as a discriminated union, price calculation |
| `src/schemas.ts` | Zod schema with `z.discriminatedUnion("detail-type", ...)` |
| `src/assert-never.ts` | Exhaustiveness helper |
| `src/process.ts` | Exhaustive `switch` over all event types |
| `src/notifications.ts` | Handler map checked with `satisfies` |
| `src/handler.ts` | Lambda handler (EventBridge) |
| `test/process.test.ts` | Runtime tests with Vitest |
| `test/types.test-d.ts` | Compile-time tests with `@ts-expect-error` |
| `serverless.yml` | Serverless Framework v4 configuration |
| `events/rental-started.json` | Sample event for `aws events put-events` |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy (requires AWS credentials and Serverless Framework v4):

```bash
serverless deploy
aws events put-events --entries file://events/rental-started.json --region eu-central-1
serverless remove
```

## Tested versions

TypeScript 7.0.2, Zod 4.6.7, Vitest 5.1.2, Node.js 22 (12/03/2026). `serverless.yml` validated as YAML, not deployed.
