# Detecting AI hallucinations: verify quotes in TypeScript

Example code for the article [Detecting AI hallucinations: verify quotes in TypeScript](https://sascha-ms.de/en/detecting-ai-hallucinations-typescript) (German version: [KI-Halluzinationen erkennen: Zitate prüfen mit TypeScript](https://sascha-ms.de/2026/7411-ki-halluzinationen-erkennen)).

A Lambda function answers questions about the rental terms of the fictional bike rental "Spokeworks" with Amazon Bedrock. The model must back every statement with a verbatim quote. TypeScript code checks that every quote really appears in the cited section and that every number in the answer is backed by a quote. If the check fails, the handler retries once and otherwise returns an honest fallback.

## Files

| File | Purpose |
| --- | --- |
| `src/sources.ts` | Rental terms with fixed section IDs |
| `src/prompt.ts` | System prompt that demands verbatim citations as JSON |
| `src/check.ts` | Zod schema plus quote and number check |
| `src/handler.ts` | Lambda handler: Bedrock Converse call, one retry, fallback |
| `test/check.test.ts` | Vitest tests for the check |
| `serverless.yml` | Serverless Framework v4: function behind an HTTP API |

## Run

```bash
npm install
npm run typecheck
npm test
serverless deploy
```

Tested with Node.js 22, TypeScript 7.1, Vitest 5.1, Zod 4.6, @aws-sdk/client-bedrock-runtime 3.1200 and Serverless Framework v4. Deploying needs an AWS account with access to Amazon Bedrock in eu-central-1; adjust `MODEL_ID` in `serverless.yml` to a model enabled in your account.
