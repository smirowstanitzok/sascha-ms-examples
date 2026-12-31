# Time to first token: measure Bedrock streaming in Lambda

Example code for the article
[Time to first token: measure Bedrock streaming in Lambda](https://sascha-ms.de/en/time-to-first-token-bedrock-lambda)
(German version: [Time to First Token messen: Bedrock-Streaming in Lambda](https://sascha-ms.de/2026/7231-time-to-first-token-bedrock)).

A Lambda function with a streaming function URL calls Amazon Bedrock with `ConverseStream`,
passes every text chunk on to the client and measures the time to the first real text token.
The values go to CloudWatch via the Embedded Metric Format (EMF). The `serverless.yml`
creates two alarms: a static p90 alarm on your own measurement and an anomaly detection
alarm on the Bedrock metric `TimeToFirstToken`.

## Files

| File | Purpose |
| --- | --- |
| `src/ttft.ts` | Generator that forwards text chunks and measures TTFT, total time and output tokens per second |
| `src/metrics.ts` | Builds the EMF log line (only `ModelId` as a dimension) |
| `src/handler.ts` | Streaming Lambda handler with `ConverseStream` |
| `src/awslambda.d.ts` | Types for the `awslambda` globals of the Lambda Node.js runtime |
| `test/ttft.test.ts` | Vitest tests with a fake stream and a fake clock (no AWS needed) |
| `serverless.yml` | Function URL in `RESPONSE_STREAM` mode, IAM permission, SNS topic and two alarms |

## Run the tests

```bash
npm install
npm run typecheck
npm test
```

## Deploy

You need an AWS account with access to the Bedrock model set in `params.default.modelId`
(an EU inference profile in `eu-central-1` by default) and the Serverless Framework v4.

```bash
npx serverless deploy --stage dev

URL="https://<your-function-url>.lambda-url.eu-central-1.on.aws/"
curl -sN "$URL" \
  --aws-sigv4 "aws:amz:eu-central-1:lambda" \
  --user "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" \
  -H "x-amz-security-token: $AWS_SESSION_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"question":"Which book suits a rainy Sunday?"}' \
  -w '\n\nFirst byte after %{time_starttransfer} s, done after %{time_total} s\n'
```

Remove everything again with `npx serverless remove --stage dev`.

## Tested with

Node.js 22, TypeScript 5.9.3, Vitest 4.1.12, @aws-sdk/client-bedrock-runtime 3.1200.0,
@types/aws-lambda 8.10.166 (type check and unit tests; the deployment itself was not run).

The `.npmrc` sets `legacy-peer-deps=true`, because npm 10 failed to resolve the peer
dependencies of the test tools without it.
