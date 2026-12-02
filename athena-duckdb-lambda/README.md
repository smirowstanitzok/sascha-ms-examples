# Athena DuckDB from Lambda (TypeScript, AWS CDK)

Example code for the article **Athena DuckDB from Lambda: a TypeScript guide**

- English: https://sascha-ms.de/en/athena-duckdb-lambda-typescript
- German: https://sascha-ms.de/2026/4681-athena-duckdb-lambda

A fictional city library stores its loans as Parquet files in S3. A Lambda function queries an
Amazon Athena workgroup that runs on the new DuckDB engine (preview since December 1, 2026) and
returns the top categories for a month.

## Files

| File | Purpose |
| --- | --- |
| `bin/app.ts` | CDK app, stack pinned to `eu-west-1` (the preview is not available in Frankfurt) |
| `lib/library-stack.ts` | S3 bucket, Athena workgroup with `DuckDB` engine and DPU cap, Lambda function, IAM |
| `src/athena-query.ts` | Start a query, poll the status, read the rows, read DPU usage |
| `src/loans.ts` | Lambda handler with an execution parameter |
| `sql/setup.sql` | Creates the schema and a small sample table (run in the DuckDB workgroup) |
| `test/athena-query.test.ts` | Unit tests with `node:test` and a fake client, no AWS access needed |

## Run

```bash
npm install
npm test                 # compiles and runs the unit tests
npx cdk synth            # synthesizes the CloudFormation template
npx cdk deploy           # deploys to eu-west-1
```

Then run the statements in `sql/setup.sql` in the `library-duckdb` workgroup (replace `<BUCKET>` with
the `DataBucket` output) and invoke the function:

```bash
aws lambda invoke --region eu-west-1 --function-name <FunctionName> \
  --cli-binary-format raw-in-base64-out --payload '{"month":"2026-11"}' response.json
```

The first DuckDB workgroup in an account needs the service-linked role
`AWSServiceRoleForAmazonAthena` (`iam:CreateServiceLinkedRole`).

## Tested with

Node.js 22, TypeScript 7.0.2, aws-cdk-lib 2.278.0, aws-cdk 2.1149.0, @aws-sdk/client-athena 3.1183.0
(unit tests and `cdk synth` only; Athena DuckDB is a preview, behavior may change).
