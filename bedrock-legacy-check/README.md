# Bedrock legacy models: an EOL check with Lambda

A weekly AWS Lambda function that finds the Amazon Bedrock models you actually use (from CloudWatch metrics), resolves inference profiles such as `eu.anthropic…` to their foundation models, reads the model lifecycle (`ACTIVE`, `LEGACY`, EOL dates) and notifies your team via Amazon SNS when a model is legacy or no longer available.

- Article (English): https://sascha-ms.de/en/bedrock-legacy-models-eol-check
- Artikel (Deutsch): https://sascha-ms.de/2026/5486-bedrock-legacy-modelle

## Files

| File | Purpose |
| --- | --- |
| `src/lifecycle.ts` | Pure logic: classify a model (`ok`, `warn`, `critical`) and format the report |
| `src/lookup.ts` | Resolves model IDs, inference profiles and ARNs and reads the lifecycle from Bedrock |
| `src/handler.ts` | Lambda handler: collects model IDs from CloudWatch, classifies them, publishes to SNS |
| `test/lifecycle.test.ts` | Tests with the built-in Node.js test runner |
| `serverless.yml` | Serverless Framework v4: function, weekly schedule (EventBridge Scheduler), SNS topic, IAM |

## Run

```bash
npm install
npm run typecheck
npm test
serverless deploy
aws sns subscribe --region eu-central-1 \
  --topic-arn <LegacyAlertTopicArn from the deploy output> \
  --protocol email --notification-endpoint team@example.com
serverless invoke --function legacyCheck
```

Rarely used model IDs (no invocations in the last two weeks) go into the `EXTRA_MODEL_IDS` environment variable, comma-separated.

## Tested with

- Node.js 22.23 (tests with type stripping), Lambda runtime `nodejs24.x`
- TypeScript 5.9.3
- AWS SDK for JavaScript v3 3.1188.0
- Serverless Framework v4 (configuration not deployed in the test run)
