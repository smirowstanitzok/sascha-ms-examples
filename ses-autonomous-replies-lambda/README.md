# SES Autonomous Replies with an AWS Lambda reply engine

Example code for the article:

- English: https://sascha-ms.de/en/ses-autonomous-replies-lambda
- German: https://sascha-ms.de/2026/5847-ses-autonomous-replies-lambda

A fictional bike rental called Radhafen answers customer emails with Amazon SES Autonomous Replies. SES handles receiving, threading and sending; a Lambda function acts as the reply engine. Amazon Bedrock only classifies each email into a fixed category (Converse API with a forced tool call, validated with Zod). The reply itself comes from text templates and booking data in DynamoDB. Cancellations, complaints and anything unclear are handed over to a person via the `handoff` context key.

## Files

| File | Purpose |
| --- | --- |
| `src/types.ts` | Types for the reply engine event and response (`REPLY`, `NO_REPLY`, `CLOSE_CONVERSATION`, `STOP`) |
| `src/parse.ts` | Parses the MIME message with `mailparser`, reads `X-SES-CONTEXT-*` headers, strips quoted text |
| `src/classify.ts` | Bedrock Converse classifier with `toolChoice` and Zod validation |
| `src/decide.ts` | Pure decision logic: handoff, turn limit, booking status with address check |
| `src/handler.ts` | Lambda handler wiring Bedrock and DynamoDB |
| `test/decide.test.ts`, `test/parse.test.ts` | Vitest tests, no AWS needed |
| `serverless.yml` | Serverless Framework v4: function, DynamoDB table, least-privilege IAM |

## Run

```bash
npm install
npm run typecheck
npm test

# Deploy (creates real AWS resources)
serverless deploy
serverless info --verbose
```

Then connect the function `radhafen-mail-replies-dev-replyEngine` as the reply engine in the SES console (Autonomous Replies setup wizard). See the article for the full walkthrough.

Clean up with `serverless remove` and delete the SES resources the wizard created.

Tested with Node.js 22, TypeScript 7.0, Vitest 5.1, mailparser 3.15, Zod 4.6 and AWS SDK for JavaScript v3.
