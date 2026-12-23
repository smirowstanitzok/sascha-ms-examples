# CloudFormation express mode with AWS CDK and the Serverless Framework

Example code for the article:

- English: [CloudFormation Express Mode: Faster Deploys in Dev](https://sascha-ms.de/en/cloudformation-express-mode)
- German: [CloudFormation Express-Modus: schneller deployen in Dev](https://sascha-ms.de/2026/6624-cloudformation-express-modus)

A fictional bike rental: a Lambda function lists available bikes from a DynamoDB table.
The CDK variant adds an S3 bucket behind CloudFront, where express mode saves the most time.

## Files

| Path | Content |
| --- | --- |
| `cdk/bin/app.ts` | CDK app, reads the stage from the context |
| `cdk/lib/bike-rental-stack.ts` | Table, function with function URL, S3 bucket and CloudFront distribution |
| `cdk/src/list-bikes.ts` | Lambda handler |
| `cdk/scripts/wait-until-ready.ts` | Polls a URL until it is ready after an express deploy |
| `cdk/scripts/wait-until-ready.test.ts` | Tests with a fake clock (no AWS needed) |
| `cdk/package.json` | Deploy scripts: express for dev and preview, standard for prod |
| `serverless/serverless.yml` | Serverless Framework v4 service with `deploymentMode` per stage via `params` |
| `serverless/src/list-bikes.ts` | Lambda handler |

## Run

```bash
cd cdk
npm install
npm run typecheck
npm test
npm run synth
npm run deploy:dev       # cdk deploy --express
npm run deploy:preview   # cdk deploy --express --rollback
npm run deploy:prod      # standard mode
```

```bash
cd serverless
npm install
npx serverless deploy --stage dev       # express, rollback off
npx serverless deploy --stage preview   # express, rollback on
npx serverless deploy --stage prod      # standard
```

Deploying needs AWS credentials and creates billable resources. Remove dev stacks with `npm run destroy:dev` or `npx serverless remove --stage dev`.

## Checked with

- Node.js 22, TypeScript 5.9
- AWS CDK CLI 2.1152.0, aws-cdk-lib 2.279.0 (type check, tests and `cdk synth`; no deployment)
- Serverless Framework v4 (`serverless.yml` syntax per the official docs; not deployed)
