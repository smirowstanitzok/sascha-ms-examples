# Fix Bedrock ThrottlingException: retries and max_tokens

Example code for the article **[Fix Bedrock ThrottlingException: retries and max_tokens](https://sascha-ms.de/en/fix-bedrock-throttlingexception)** (German version: [Bedrock ThrottlingException beheben: Retries und max_tokens](https://sascha-ms.de/2026/7132-bedrock-throttlingexception)).

A fictional public library writes short catalog descriptions for new books with Amazon Bedrock. An SQS queue feeds at most two Lambda workers. Each request uses a task-specific `max_tokens` (Bedrock reserves input tokens + `max_tokens` from the TPM quota when a request starts). On the first `ThrottlingException` in a batch, the worker stops calling Bedrock, reports the remaining messages through a partial batch response and pushes them back with `ChangeMessageVisibility` for at least 60 seconds plus jitter.

## Files

| File | Purpose |
| --- | --- |
| `src/errors.ts` | Classifies SDK errors as throttling, transient or fatal |
| `src/max-tokens.ts` | `max_tokens` per task and the quota formulas (reservation, final consumption) |
| `src/bedrock.ts` | Bedrock Converse client with `adaptive` retry mode and a small number of attempts |
| `src/handler.ts` | SQS handler: stop on first throttle, partial batch response, growing visibility delay |
| `lib/blurb-stack.ts` | AWS CDK: queue + DLQ, NodejsFunction, SQS event source with `maxConcurrency: 2`, IAM for an inference profile |
| `bin/app.ts` | CDK app, takes `inferenceProfileId` from context |
| `test/*.test.ts` | 10 Vitest tests with `aws-sdk-client-mock` |

## Run

```bash
npm install
npx tsc --noEmit
npx vitest run
npx cdk synth -q
# with AWS credentials and a bootstrapped account:
npx cdk deploy -c inferenceProfileId=<your-eu-inference-profile-id>
```

Expected: `Test Files 3 passed`, `Tests 10 passed` and a template in `cdk.out`.

## Tested with

Node.js 22, TypeScript 5.9.3, Vitest 3.2.7, AWS SDK for JavaScript v3.1198, aws-cdk-lib 2.280.0 (type check, 10 passing tests, `cdk synth`). Not deployed.

The stack sets `AWS_NEW_RETRIES_2026=true` to opt in to the updated SDK retry behavior described in the AWS SDKs and Tools Reference Guide. Deploying creates billable resources (SQS, Lambda) and Bedrock usage. Remove them with `npx cdk destroy`.
