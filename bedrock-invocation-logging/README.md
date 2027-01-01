# Bedrock invocation logging: set up and analyze

Example code for the article:

- English: [Bedrock invocation logging: set up and analyze](https://sascha-ms.de/en/bedrock-invocation-logging)
- German: [Bedrock Invocation Logging einrichten und auswerten](https://sascha-ms.de/2027/7452-bedrock-invocation-logging)

A CDK app that turns on Amazon Bedrock model invocation logging to CloudWatch Logs (via an `AwsCustomResource`, because CloudFormation has no resource for it), saves six Logs Insights queries and deploys a sample Lambda function that calls Bedrock with `requestMetadata`. A small script derives a `maxTokens` suggestion per feature from p99 and truncation rate. The domain (a city library) is fictional.

## Files

| File | Purpose |
| --- | --- |
| `bin/app.ts` | CDK app entry point (`-c logTextData=true` turns on text data) |
| `lib/invocation-logging-stack.ts` | Log group, logging role, custom resource, saved queries, sample Lambda |
| `lambda/recommend.ts` | Lambda function calling Bedrock Converse with `requestMetadata` |
| `src/queries.ts` | The six Logs Insights queries |
| `src/tuning.ts` | Logic for the `maxTokens` suggestion |
| `src/run-query.ts` | Runs a Logs Insights query and polls for the result |
| `scripts/tune-max-tokens.ts` | Prints suggestions for the last N days |
| `test/*.test.ts` | Vitest tests (no AWS credentials needed) |

## Run

```bash
npm install
npm test            # unit tests
npx tsc --noEmit    # type check
npx cdk synth       # synthesize the stack
npx cdk deploy      # deploy (text data off)
npx cdk deploy -c logTextData=true   # deploy with prompts and answers logged
npm run tune -- 14  # analyze the last 14 days (needs AWS credentials)
```

Note: there is only one invocation logging configuration per account and Region. Deploying this stack overwrites an existing configuration, and deleting it removes the configuration.

## Checked versions

Node.js 22, aws-cdk-lib 2.280.1, aws-cdk 2.1153.0, @aws-sdk/* 3.1200.0, TypeScript 7.1.2, Vitest 5.1.2 (checked with `tsc --noEmit`, `vitest run` and `cdk synth`).
