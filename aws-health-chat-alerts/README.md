# AWS Health events in team chat

Example code for the article **AWS Health events in team chat with EventBridge**:

- English: https://sascha-ms.de/en/aws-health-events-team-chat
- German: https://sascha-ms.de/2026/5561-aws-health-events-team-chat

An EventBridge rule in `us-west-2` receives account-specific AWS Health events from all Regions (simplified integration). A Lambda function deduplicates them with a conditional write to DynamoDB and posts a short text to a chat webhook (`{"text": "..."}` format, e.g. Slack or Mattermost). Failed deliveries end up in an SQS queue via `onFailure`.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Function, EventBridge rule, DynamoDB table with TTL, SQS queue for failures |
| `src/health.ts` | Types, priority, dedupe key and chat text (no AWS calls) |
| `src/handler.ts` | Lambda handler: claim in DynamoDB, read webhook URL from Parameter Store, post to chat |
| `test/health.test.ts` | Unit tests with the Node.js test runner |
| `events/lambda-lifecycle.json` | Sample event based on the AWS Health EventBridge schema (made-up values) |

## Run

```bash
npm install
npm run typecheck
npm test

aws ssm put-parameter --region us-west-2 --name /health-alerts/webhook-url \
  --type SecureString --value "https://chat.example.com/hooks/YOUR-SECRET-PATH"
serverless deploy
serverless invoke --function notify --path events/lambda-lifecycle.json
```

## Tested with

Node.js 22, TypeScript 5.x, tsx 4.x (`tsc --noEmit` and 5 passing tests). `serverless.yml` targets Serverless Framework v4 and was validated as YAML, not deployed.
