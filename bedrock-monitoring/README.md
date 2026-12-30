# Bedrock monitoring: CloudWatch alarms for throttling

Example code for the article **[Bedrock monitoring: CloudWatch alarms for throttling](https://sascha-ms.de/en/bedrock-monitoring-cloudwatch-alarms)** (German version: [Bedrock Monitoring: CloudWatch-Alarme gegen Drosselung](https://sascha-ms.de/2026/7166-bedrock-monitoring)).

A fictional public library uses Amazon Bedrock for three tasks (genre, blurb, recommendation), each with its own `max_tokens`. An SQS worker calls the Converse API and writes one log line per call in CloudWatch Embedded Metric Format (input/output tokens, `max_tokens`, truncated yes/no) with the dimensions `Service` and `Service + Task`. The Serverless Framework stack adds a throttle-rate alarm (metric math over `Invocations` and `InvocationThrottles`), alarms for server errors, truncated answers and the dead-letter queue, a CloudWatch dashboard with `SEARCH` expressions, and a weekly Lambda that compares the p99 of output tokens per task with the configured `max_tokens` and sends suggestions via SNS.

## Files

| File | Purpose |
| --- | --- |
| `src/tasks.ts` | Tasks with their own `max_tokens` and system prompt |
| `src/metrics.ts` | Builds and logs the EMF line per Bedrock call |
| `src/worker.ts` | SQS handler: Converse call, EMF metric, partial batch response |
| `src/recommend.ts` | Pure function: suggests keep / lower / raise for `max_tokens` |
| `src/report.ts` | Weekly handler: `GetMetricData` (p99, SampleCount, truncated) and SNS message |
| `serverless.yml` | Queue + DLQ, functions, SNS topic, four alarms, dashboard, outputs |
| `test/*.test.ts` | 7 tests with the Node.js test runner |

## Run

```bash
npm install
npm run typecheck
npm test
# with AWS credentials and Serverless Framework v4:
serverless deploy --param="modelId=<your-eu-inference-profile-id>"
serverless invoke -f report
```

Expected: `# tests 7` and `# pass 7`.

## Tested with

Node.js 22, TypeScript 5.9.3, tsx 4, AWS SDK for JavaScript v3.1199 (type check and 7 passing tests). `serverless.yml` and the dashboard JSON were checked for valid syntax; the stack was not deployed.

Deploying creates billable resources (SQS, Lambda, SNS, CloudWatch custom metrics, alarms, dashboard) and Bedrock usage. Remove them with `serverless remove`.
