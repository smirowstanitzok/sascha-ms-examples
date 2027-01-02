# Mask CloudWatch Logs: protect PII in Lambda logs

Example project for the article
- English: https://sascha-ms.de/en/mask-cloudwatch-logs
- German: https://sascha-ms.de/2027/7589-cloudwatch-logs-maskieren

A fictional library assistant (Lambda + Amazon Bedrock) whose log group gets a
CloudWatch Logs data protection policy. Email addresses, German phone numbers,
addresses, bank account numbers, library card numbers and German IBANs are masked
when they are ingested. Audit findings go to a separate log group, an alarm fires
on `LogEventsWithFindings`, and a managed policy grants `logs:Unmask` only for
this log group.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4 service with the data protection policy on `AskLogGroup` |
| `src/ask.ts` | Lambda handler that calls Bedrock (Converse API) |
| `src/logger.ts` | JSON logger: pseudonymized user ID, question text only with `LOG_PROMPTS=true` |
| `scripts/check-policy.ts` | Validates the policy in `serverless.yml` before deploying |
| `cdk/masking-stack.ts` | The same setup with AWS CDK |
| `*.test.ts` | Tests with `node:test` |

## Commands

```bash
npm install
npm run typecheck
npm test
npm run check-policy

# Serverless Framework (test stage, question text logged to test masking)
npx serverless deploy --stage test --param="logPrompts=true"
npx serverless invoke -f ask --stage test -d '{"userId":"reader-4711","question":"My card is BIB-20251234, please send the reminder to anna@example.org"}'

# AWS CDK
npx cdk synth --app "npx tsx cdk/masking-stack.ts"
```

Checked with Node.js 22, TypeScript 7.1, aws-cdk-lib 2.280, yaml 2.9 and
@aws-sdk/client-bedrock-runtime 3.1200 (typecheck, tests and `cdk synth`; no deployment).
