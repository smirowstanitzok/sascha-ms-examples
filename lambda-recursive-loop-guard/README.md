# Stop a Lambda infinite loop with recursion detection

Example code for the article
**[Stop a Lambda infinite loop with recursion detection](https://sascha-ms.de/en/lambda-infinite-loop)**
(German original: [Lambda Endlosschleife verhindern: Rekursionserkennung nutzen](https://sascha-ms.de/2026/6168-lambda-endlosschleife)).

A fictional city library uploads book covers to S3. A Lambda function writes a small
metadata file for every cover, without ever triggering itself again. A second function
shows an intended repeat through SQS with a hard hop limit.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4: S3 trigger on `uploads/` only, tight IAM, `RecursiveLoop: Terminate`, alarms on `RecursiveInvocationsDropped` |
| `src/keys.ts` | Prefixes and key logic (`uploads/` → `meta/`) |
| `src/handler.ts` | `coverMeta`: writes metadata to `meta/`, ignores everything else |
| `src/hops.ts` | Hop counter for intended repeats |
| `src/recheck.ts` | `recheck`: re-queues a message with delay, at most 5 times |
| `cdk/covers-stack.ts`, `cdk/app.ts` | The same setup with AWS CDK |
| `test/*.test.ts` | Unit tests with `node:test` |

## Run

```bash
npm install
npx tsc --noEmit
npm test                 # 9 tests
npx cdk synth            # CDK variant
serverless deploy --stage dev --param="alarmEmail=you@example.com"
```

Node.js 22.18 or newer runs the TypeScript tests directly (type stripping).

## Tested with

Node.js 22.23, TypeScript 5.9.3, @aws-sdk/client-s3 3.1194.0, aws-cdk-lib 2.279.0,
aws-cdk 2.1151.0, esbuild 0.28.2. The Serverless Framework deployment was not run
against a real AWS account; the YAML was validated.

Clean up afterwards with `aws s3 rm s3://<bucket> --recursive` and `serverless remove --stage dev`.
