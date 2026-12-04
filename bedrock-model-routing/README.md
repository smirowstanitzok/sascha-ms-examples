# Model routing with Bedrock

Example code for the article **Model routing with Bedrock: cheaper, still good**.

- English article: https://sascha-ms.de/en/model-routing-bedrock
- German article: https://sascha-ms.de/2026/4978-modell-routing-bedrock

A small Lambda router in TypeScript: a rule assigns points to each request and sends it to a small or a large Bedrock model via the Converse API. If the small model's answer is weak (stopReason other than `end_turn`, empty, or invalid JSON when JSON is expected) or the small model is throttled, the router escalates once to the large model. Each call writes one CloudWatch Embedded Metric Format log line.

## Files

| File | Purpose |
| --- | --- |
| `src/classify.ts` | Routing rule (pure function, no AWS dependency) |
| `src/router.ts` | Router with one-step escalation |
| `src/handler.ts` | Lambda handler for the HTTP API, EMF metrics |
| `test/*.test.ts` | Tests with a fake Converse function (no AWS needed) |
| `serverless.yml` | Serverless Framework v4 deployment |

## Run

```bash
npm install
npx tsc --noEmit
npm test

serverless deploy \
  --param="lightModelId=<ID of the small model>" \
  --param="heavyModelId=<ID of the large model>"
```

Use model IDs or inference profile IDs from the Bedrock model catalog in your Region.

The HTTP API in this example has no authentication. Add an authorizer and throttling before using it beyond an experiment.

## Tested with

Node.js 22, TypeScript 7.0, tsx 4.23, @aws-sdk/client-bedrock-runtime 3.1184, Serverless Framework 4.
