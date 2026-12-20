# Testing LLM code: mock Bedrock calls with Vitest

Example code for the article
[Testing LLM code: mock Bedrock calls with Vitest](https://sascha-ms.de/en/testing-llm-code-bedrock-vitest)
(German version: [LLM-Code testen: Bedrock-Aufrufe mit Vitest mocken](https://sascha-ms.de/2026/6182-llm-code-testen)).

A small Lambda function classifies support messages for a fictional bike rental shop via the Amazon Bedrock Converse API. The tests cover four layers: pure functions, a mocked Bedrock client (aws-sdk-client-mock), recorded model answers as fixtures and an optional live smoke test.

## Files

| File | Purpose |
| --- | --- |
| `src/classify.ts` | Prompt, Zod contract, parser and the Bedrock call |
| `src/handler.ts` | Lambda handler (HTTP API), returns 503 on throttling |
| `test/classify.test.ts` | Tests for the pure functions |
| `test/handler.test.ts` | Handler tests with a mocked Bedrock client and fixture replay |
| `test/fixtures/*.json` | Recorded model answers as regression tests |
| `test/live.test.ts` | Live smoke test, runs only with `RUN_LIVE=1` |
| `serverless.yml` | Deployment with Serverless Framework v4 |

## Run

```bash
npm install
npm run typecheck
npm test
```

Live test against Bedrock (needs AWS credentials and model access):

```bash
aws bedrock list-inference-profiles --region eu-central-1 --type-equals SYSTEM_DEFINED --query "inferenceProfileSummaries[?starts_with(inferenceProfileId, 'eu.anthropic')].inferenceProfileId" --output text
AWS_REGION=eu-central-1 MODEL_ID=<ID from the list> npm run test:live
```

Deploy:

```bash
serverless deploy --param="modelId=<ID from the list>"
```

## Tested with

Node.js 22, TypeScript 5.9, Vitest 3.2, aws-sdk-client-mock 4.1, @aws-sdk/client-bedrock-runtime 3.1194, Zod 3.25 (December 2026).
