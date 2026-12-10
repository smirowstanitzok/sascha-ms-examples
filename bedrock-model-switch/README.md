# Switch Bedrock models without a deployment

Example code for the article
- English: https://sascha-ms.de/en/switch-bedrock-models-without-deployment
- German: https://sascha-ms.de/2026/5500-bedrock-modell-wechseln

A Lambda function reads its Bedrock model choice from a Parameter Store parameter with the label `live`, sends a configurable share of requests to a candidate model (sticky per customer ID) and can be rolled back by moving the label.

## Files

| File | Purpose |
| --- | --- |
| `src/model-config.ts` | Validates the JSON config and picks the model per request |
| `src/handler.ts` | Lambda handler: loads the parameter (Powertools, 60 s cache), calls Bedrock Converse, logs one line per request |
| `lib/model-switch-stack.ts` | AWS CDK stack: parameter, Lambda function, IAM, HTTP API |
| `bin/app.ts` | CDK app |
| `scripts/check-config.ts` | Validates a config file before you write it to Parameter Store |
| `test/model-config.test.ts` | Unit tests (node:test) |
| `candidate-10.json` | Example config: 10 % of requests to the candidate |

## Run

```bash
npm install
npx tsc --noEmit
npm test
npx cdk deploy
aws ssm label-parameter-version --name /bookshop/ai/model --labels live
```

Switch 10 % of the traffic to the candidate:

```bash
npx tsx scripts/check-config.ts candidate-10.json
aws ssm put-parameter --name /bookshop/ai/model --value file://candidate-10.json --overwrite
aws ssm label-parameter-version --name /bookshop/ai/model --parameter-version 2 --labels live
```

Roll back:

```bash
aws ssm label-parameter-version --name /bookshop/ai/model --parameter-version 1 --labels live
```

The model IDs are examples. Check the current IDs with `aws bedrock list-inference-profiles`.

## Tested with

Node.js 22, TypeScript 7.0.2, aws-cdk-lib 2.278.0, aws-cdk 2.1149.0, @aws-lambda-powertools/parameters 2.37.0, @aws-sdk/client-bedrock-runtime 3.1188.0 (`tsc --noEmit`, `npm test` and `cdk synth` without AWS credentials). Lambda runtime: nodejs24.x.
