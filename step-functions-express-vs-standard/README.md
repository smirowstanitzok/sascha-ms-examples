# Step Functions Express vs Standard: costs compared

Example code for the article **[Step Functions Express vs Standard: Costs Compared](https://sascha-ms.de/en/step-functions-express-vs-standard)** · German version: [Step Functions Express oder Standard? Kosten im Vergleich](https://sascha-ms.de/2026/4318-step-functions-express-standard)

A fictional bike rental shop ("Radhof") with two workflows:

- **Booking quote** as a synchronous **Express** workflow (validate booking, calculate price)
- **Return reminder** as a **Standard** workflow (waits until the return date, then sends a reminder)

Plus a small TypeScript cost calculator that compares Standard and Express pricing for your own workload.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Lambda functions, IAM role, log group and both state machines (JSONata) as CloudFormation resources |
| `src/cost.ts` | Cost model for Standard (per transition) and Express (requests + duration × memory, tiered) |
| `src/compare.ts` | Runs three example scenarios and prints the break-even point |
| `src/handlers/*.ts` | Lambda handlers: validate booking, calculate quote, send reminder |
| `test/*.test.ts` | Tests with `node:test`, including checks against the AWS pricing examples |

## Run locally

```bash
npm install
npm run typecheck
npm test
npm run compare
```

## Deploy (optional)

Requires an AWS account, a configured AWS CLI and Serverless Framework v4.

```bash
npm install -g serverless
serverless deploy
aws stepfunctions start-sync-execution --region eu-central-1 \
  --state-machine-arn <BookingQuoteStateMachineArn> \
  --input '{"bookingId":"b-42","bikeType":"ebike","hours":3}'
serverless remove
```

## Tested with

Node.js 22.23, TypeScript 5.9, node:test (11 tests green), ASL definitions validated with asl-validator. Prices: US East (N. Virginia), checked on 2026-11-29. Deployment itself was not run against AWS.
