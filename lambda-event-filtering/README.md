# Lambda event filtering: react only to real status changes

Example code for the article
- English: [Lambda event filtering: react only to status changes](https://sascha-ms.de/en/lambda-event-filtering-status-changes)
- German: [Lambda Event Filtering: nur echte Statuswechsel verarbeiten](https://sascha-ms.de/2026/5574-lambda-event-filtering)

A bookshop stores orders in DynamoDB. A Lambda function publishes `OrderShipped` to EventBridge,
but only when an order has just switched to `SHIPPED`. Two filter patterns on the event source mapping
drop every other stream record before the function is invoked.

## Files

| File | Purpose |
| --- | --- |
| `src/status-filter.ts` | Builds the filter patterns for "status changed to X" |
| `src/transition.ts` | Same rule as a guard inside the function |
| `src/order-shipped.ts` | Handler: publishes `OrderShipped`, marks the order, partial batch responses |
| `lib/orders-stack.ts`, `bin/app.ts` | AWS CDK stack (table with NEW_AND_OLD_IMAGES stream, function, filters, failure queue) |
| `serverless.yml` | Alternative setup with Serverless Framework v4 |
| `test/*.test.ts` | Tests with `node:test` and `aws-sdk-client-mock`, no AWS account needed |

## Run

```bash
npm install
npm test
npx cdk synth
npx cdk deploy
```

Tested with Node.js 22, TypeScript 7.0, aws-cdk-lib 2.279, AWS SDK for JavaScript v3.
