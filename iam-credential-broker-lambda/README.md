# AWS IAM Credential Broker with Lambda

Example code for the article
[“IAM Credential Broker: OAuth for Lambda without secrets”](https://sascha-ms.de/en/iam-credential-broker-lambda)
(German version: [“IAM Credential Broker: OAuth-Tokens für Lambda ohne Secrets”](https://sascha-ms.de/2026/4620-iam-credential-broker-lambda)).

A fictional bike rental runs a nightly Lambda function. It checks spare parts in an external parts catalog
(API key) and creates work orders in an external maintenance planner (OAuth client credentials grant).
Neither the API key nor the OAuth client secret ever reaches the Lambda function: AWS IAM Credential Broker
(public preview since November 2026) holds them and returns only what the function needs at run time.

## Files

| File | Purpose |
| --- | --- |
| `scripts/setup-providers.ts` | One-time setup: credential provider pool, OAuth provider, API key provider |
| `src/broker-credentials.ts` | Small wrapper with an in-memory cache for tokens and API keys |
| `src/handler.ts` | Scheduled Lambda function that calls both external APIs |
| `serverless.yml` | Serverless Framework v4 service with a least-privilege role per function |
| `test/broker-credentials.test.ts` | Unit tests for the cache (no AWS account needed) |

## Run

```bash
npm install
npm run build   # type check
npm test        # unit tests
```

Setup and deploy (needs an AWS account, the secrets from the article and the Serverless Framework v4):

```bash
export MAINTENANCE_SECRET_ARN=arn:aws:secretsmanager:...
export PARTS_SECRET_ARN=arn:aws:secretsmanager:...
export MAINTENANCE_CLIENT_ID=bike-rental-nightly
export MAINTENANCE_DISCOVERY_URL=https://auth.maintenance-planner.example/.well-known/openid-configuration
npm run setup
# store the two printed ARNs in SSM Parameter Store, then:
serverless deploy
```

Tested with Node.js 22, TypeScript 5.7, `@aws-sdk/client-credentialbroker` 3.1182.0 and
`@aws-sdk/client-credentialbroker-control` 3.1182.0. Credential Broker is in preview, so APIs may change.
