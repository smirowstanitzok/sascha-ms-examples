# Lambda runtime deprecation 2027: find outdated runtimes

Example code for the article
[Lambda runtime deprecation 2027: find outdated runtimes](https://sascha-ms.de/en/lambda-runtime-deprecation-2027)
(German version: [Lambda Runtime Deprecation 2027: alte Runtimes finden](https://sascha-ms.de/2026/4827-lambda-runtime-deprecation)).

A small runtime guard for AWS Lambda: an inventory script that finds functions and published versions
with expiring runtimes in all Regions, a CI check for synthesized CloudFormation templates and a weekly
report with the Serverless Framework.

## Files

| File | Purpose |
| --- | --- |
| `src/runtime-calendar.ts` | Deprecation, block-create and block-update dates per runtime, `classifyRuntime()` |
| `src/inventory.ts` | `ListFunctions` with `FunctionVersion: "ALL"` per Region, CSV and summary |
| `src/scan-cli.ts` | Command line inventory across all enabled Regions |
| `src/check-template.ts` | CI guard for `.serverless/*.json` or `cdk.out/*.template.json` (exit code 1 on findings) |
| `src/report-handler.ts` | Lambda handler for the weekly SNS report |
| `serverless.yml` | Serverless Framework v4 service with EventBridge schedule and SNS email |
| `test/*.test.ts` | Tests with the built-in Node.js test runner |

## Run

```bash
npm install
npm test
npm run scan -- --regions eu-central-1,eu-west-1 > runtimes.csv
npm run build && node dist/src/check-template.js --warn-days 180 .serverless/cloudformation-template-update-stack.json
serverless deploy --param="reportEmail=you@example.com"
```

The scan needs AWS credentials with `lambda:ListFunctions` and `ec2:DescribeRegions`.

## Checked with

- Node.js 22, TypeScript 7.0.2, AWS SDK for JavaScript v3 (3.1184.0)
- 12 tests with `node --test`
- `serverless.yml` checked with a YAML parser (no `serverless package` run, no AWS account)

Runtime dates as of December 2026 – always compare with the
[Lambda runtimes table](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html).
