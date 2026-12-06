# API Gateway Step Functions: synchronous workflows without Lambda

Example code for the article
- English: [API Gateway Step Functions: sync workflows without Lambda](https://sascha-ms.de/en/api-gateway-step-functions-integration)
- German: [API Gateway Step Functions: synchroner Workflow ohne Lambda](https://sascha-ms.de/2026/5056-api-gateway-step-functions)

A REST API in Amazon API Gateway starts an Express workflow in AWS Step Functions via `StartSyncExecution` – no Lambda function in between. The workflow (JSONata) reads an offer from DynamoDB and calculates a price for a fictional bike rental. A VTL mapping template turns the always-200 response of `StartSyncExecution` into real status codes (200, 404, 409, 502).

## Files

| File | Purpose |
| --- | --- |
| `statemachine/quote.asl.json` | Express workflow in ASL with JSONata |
| `lib/quote-api-stack.ts` | CDK stack: DynamoDB table, state machine, REST API with validation |
| `lib/response-template.ts` | VTL response mapping (status codes) |
| `lib/http-api-variant.ts` | Variant with an HTTP API (`HttpStepFunctionsIntegration`) |
| `bin/app.ts` | CDK app |
| `test/asl-runner.ts` | Tiny local runner to evaluate the JSONata workflow without AWS |
| `test/workflow.test.ts` | Workflow tests |
| `test/response-template.test.ts` | VTL template tests with velocityjs |
| `test/stack.test.ts` | CDK assertions |

## Run

```bash
npm install
npm test          # local tests, no AWS account needed
npx cdk synth     # CloudFormation template
npx cdk deploy    # needs AWS credentials and a bootstrapped account
```

After deploying, add a test item and call the API:

```bash
aws dynamodb put-item --table-name "<OffersTableName>" --item '{"stationId":{"S":"hafen-1"},"bikeType":{"S":"ebike"},"available":{"N":"3"},"hourlyCents":{"N":"600"},"dayCents":{"N":"3500"}}'
curl -s -X POST "<QuoteApiEndpoint>quotes" -H "Content-Type: application/json" -d '{"stationId":"hafen-1","bikeType":"ebike","hours":2}'
```

Delete the stack afterwards with `npx cdk destroy`.

## Tested with

Node.js 22, aws-cdk-lib 2.278.0, aws-cdk 2.1149.0, TypeScript 7.0, jsonata 2.3.1, velocityjs 2.1.7, vitest 5.1.2 (December 2026).
