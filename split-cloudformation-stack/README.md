# Split a CloudFormation stack without losing data

Example code for the article **“Split a CloudFormation stack without losing data”**
([English](https://sascha-ms.de/en/split-cloudformation-stack) · [German](https://sascha-ms.de/2026/6706-cloudformation-stack-aufteilen)).

A fictional bike rental keeps a DynamoDB table, an S3 bucket, an IAM role and a Lambda function in one stack.
The example moves the table and the bucket into a new data stack with CloudFormation stack refactoring,
once with the AWS CLI and once with `cdk refactor`.

## Files

| Path | Purpose |
| --- | --- |
| `templates/before.yaml` | Starting point: one stack for everything |
| `templates/bike-rental-data.yaml` | New data stack with exports |
| `templates/bike-rental.yaml` | Remaining app stack with `Fn::ImportValue` |
| `scripts/check-refactor.ts` | Local pre-check: added/removed resources, unsupported types, `AWS::StackName`, missing `Retain` |
| `lib/rental-resources.ts`, `lib/stacks.ts`, `lib/build-app.ts`, `bin/app.ts` | CDK app with a `phase` context value (`before` / `after`) |
| `test/*.test.ts` | Vitest tests for the pre-check and for “same resources before and after” |

## Run it

```bash
npm install          # npm 11+ recommended; with npm 10 use --legacy-peer-deps
npm run build        # type check
npm test             # vitest
npx tsx scripts/check-refactor.ts --before templates/before.yaml --after templates/bike-rental-data.yaml templates/bike-rental.yaml
npx cdk synth -c phase=before
npx cdk synth
```

AWS CLI flow (needs credentials, try it in a dev account first):

```bash
aws cloudformation deploy --stack-name bike-rental --template-file templates/before.yaml --capabilities CAPABILITY_IAM
aws cloudformation create-stack-refactor \
  --stack-definitions \
    StackName=bike-rental-data,TemplateBody@=file://templates/bike-rental-data.yaml \
    StackName=bike-rental,TemplateBody@=file://templates/bike-rental.yaml \
  --enable-stack-creation
aws cloudformation list-stack-refactor-actions --stack-refactor-id <id>
aws cloudformation execute-stack-refactor --stack-refactor-id <id>
```

CDK flow:

```bash
npx cdk bootstrap
npx cdk deploy -c phase=before
npx cdk refactor --unstable=refactor --dry-run
npx cdk refactor --unstable=refactor
```

`cdk refactor` is in preview and requires `--unstable=refactor`.

## Tested with

Node.js 22.24, TypeScript 5.9.3, aws-cdk-lib 2.279.0, aws-cdk CLI 2.1152.0, Vitest 4.1, yaml 2.9 (December 2026).
The AWS commands were not executed against a real account in this example; the templates pass `cfn-lint`.
