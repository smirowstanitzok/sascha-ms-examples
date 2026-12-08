# JSONata in Step Functions: a hands-on guide with tests

Example code for the article:

- English: [JSONata in Step Functions: a hands-on guide with tests](https://sascha-ms.de/en/jsonata-step-functions)
- German: [JSONata in Step Functions: Einstieg mit lokalen Tests](https://sascha-ms.de/2026/5284-jsonata-step-functions)

A Step Functions workflow written in JSONata bills the return of a rental bike at a fictional bike rental shop: it sets variables, calculates the price in cents, branches on reported damage and saves the invoice to DynamoDB without a Lambda function. A small local runner evaluates the JSONata expressions with the `jsonata` library (version 2.0.6, the version Step Functions implements), so you can test the workflow without an AWS account.

## Files

| File | Purpose |
| --- | --- |
| `statemachine/rental-return.asl.json` | Workflow definition (ASL with `QueryLanguage: JSONata`) |
| `src/asl-runner.ts` | Local runner: Pass, Choice, Task (mocked), Succeed, Fail, Catch |
| `test/rental-return.test.ts` | Six tests with the built-in Node test runner |
| `lib/rental-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK stack: DynamoDB table, state machine, log group |
| `events/rental.json` | Sample input for `test-state` and `start-execution` |

## Run

```bash
npm install
npm test            # local tests, no AWS account needed
npm run typecheck
npx cdk synth       # needs no credentials
npx cdk deploy      # needs an AWS account and cdk bootstrap
```

Test a single state in AWS with the TestState API:

```bash
aws stepfunctions test-state \
  --definition file://statemachine/rental-return.asl.json \
  --state-name CalculatePrice \
  --input file://events/rental.json \
  --variables '{"rentalId":"R-1001","minutes":40,"freeMinutes":15,"centsPerMinute":25}' \
  --inspection-level DEBUG
```

Clean up with `npx cdk destroy`.

## Tested with

Node.js 22.23, TypeScript 7.0.2, jsonata 2.0.6, aws-cdk-lib 2.278.0, aws-cdk 2.1149.0 (`npm test` 6/6 green, `tsc --noEmit` and `cdk synth` without errors).
