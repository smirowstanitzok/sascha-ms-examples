# Bedrock cost attribution: per team, app and request

Example code for the article [Bedrock cost attribution: per team, app and request](https://sascha-ms.de/en/bedrock-cost-attribution) (German version: [Bedrock Kosten zuordnen: pro Team, App und Anfrage](https://sascha-ms.de/2026/6345-bedrock-kosten-zuordnen)).

A fictional bike rental ("Radwerk") runs two AI features on Amazon Bedrock. Each feature gets its own tagged application inference profile, and a shared TypeScript client adds request metadata to every `Converse` call. A small script estimates costs per team and feature from the Bedrock invocation logs.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4: two Lambda functions, two application inference profiles, log group and logging role |
| `src/metadata.ts` | Builds and validates request metadata (max. 16 entries, 256 characters, no email addresses) |
| `src/bedrock-client.ts` | Shared Bedrock client: profile ARN as model ID plus metadata on every call |
| `src/handlers/*.ts` | Lambda handlers for the workshop and the customer chat |
| `src/gateway-credentials.ts` | Per-person attribution via STS session tags, with credential cache |
| `scripts/estimate-costs.ts` | Estimates costs per team and feature from exported invocation logs |
| `cdk/profiles-stack.ts` | The same profiles with AWS CDK (`CfnApplicationInferenceProfile`) |
| `test/*` | Vitest tests and sample log records |

## Run locally

```bash
npm install
npm test
npm run estimate
npm run typecheck
```

## Deploy

```bash
serverless deploy --stage dev
aws bedrock put-model-invocation-logging-configuration --region eu-central-1 \
  --logging-config '{"cloudWatchConfig":{"logGroupName":"/radwerk/bedrock-invocations-dev","roleArn":"<BedrockLoggingRoleArn>"},"textDataDeliveryEnabled":true}'
```

Then activate the `team` and `feature` cost allocation tags in the management account. The prices in `scripts/estimate-costs.ts` are example values; enter current prices from the Amazon Bedrock pricing page.

Tested with Node.js 22, TypeScript 7.1, Vitest 5.1, aws-cdk-lib 2.279 and AWS SDK for JavaScript v3.1194 (December 2026).
