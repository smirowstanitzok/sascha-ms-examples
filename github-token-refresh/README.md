# Renew GitHub user tokens in AWS Lambda

Example code for the article **“GitHub refresh token: renew user tokens safely in Lambda”**

- English: https://sascha-ms.de/en/github-refresh-token-lambda
- German: https://sascha-ms.de/2026/5651-github-refresh-token-erneuern

From January 5, 2027, newly registered GitHub Apps and OAuth apps only get user access tokens that expire after eight hours. Every refresh token is single use, so parallel Lambda instances must not refresh at the same time. This example uses a short lease and a version number in DynamoDB to make sure only one instance uses the refresh token.

## Files

| File | Purpose |
| --- | --- |
| `src/github-oauth.ts` | Calls GitHub's token endpoint and detects errors returned with HTTP 200 |
| `src/token-store.ts` | DynamoDB store with conditional writes (lease + version) and an in-memory store for tests |
| `src/token-manager.ts` | Returns a valid token and refreshes it exactly once across instances |
| `src/handler.ts` | Example Lambda behind API Gateway that reads the user's GitHub profile |
| `test/token-manager.test.ts` | Seven tests, including the parallel refresh race |
| `serverless.yml` | Lambda, HTTP API and DynamoDB table (Serverless Framework v4) |

## Run the tests

```bash
npm install
npm run typecheck
npm test
```

## Deploy

```bash
aws ssm put-parameter \
  --name /github-token-refresh/dev/github-client-secret \
  --type SecureString \
  --value "YOUR_CLIENT_SECRET"

serverless deploy --stage dev --param="githubClientId=Iv23liEXAMPLE"
```

Your OAuth callback stores the first token pair with `DynamoTokenStore.saveInitial()`.

## Tested with

Node.js 22, TypeScript 5.9, AWS SDK for JavaScript v3, `node:test` via tsx. The deployment itself was not run in CI.
