# Bedrock tool use in TypeScript: an agent loop on Lambda

Example code for the article:

- English: https://sascha-ms.de/en/bedrock-tool-use-typescript-lambda
- German: https://sascha-ms.de/2026/6219-bedrock-tool-use-typescript

A small help desk assistant for a fictional public library. It uses the Amazon Bedrock Converse API with two tools (`search_books`, `place_hold`) and runs the agent loop on AWS Lambda.

## Files

| File | Purpose |
| --- | --- |
| `src/tools.ts` | Tool specs for the model and their implementations |
| `src/agent.ts` | The agent loop (`runAgent`) with `maxSteps` limit and error reporting |
| `src/handler.ts` | Lambda handler for an HTTP API |
| `test/agent.test.ts` | Vitest tests with `aws-sdk-client-mock`, no AWS access needed |
| `lib/library-agent-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK app (Lambda, HTTP API, IAM) |

## Run

```bash
npm install
npm run typecheck
npm test
# deploy (needs AWS credentials and a bootstrapped account)
aws bedrock list-inference-profiles --region eu-central-1 --type-equals SYSTEM_DEFINED --query "inferenceProfileSummaries[].inferenceProfileId" --output text
npx cdk deploy -c modelId=<inference profile ID>
```

## Tested with

Node.js 22, TypeScript 5.9, Vitest 5.1, aws-sdk-client-mock 4.1, @aws-sdk/client-bedrock-runtime 3.1194, aws-cdk-lib 2.279 (December 2026).
