# CDK cross-stack references: strong, weak and both

Example code for the article **“CDK cross-stack references: strong, weak and both”**
([English](https://sascha-ms.de/en/cdk-cross-stack-references) · [German](https://sascha-ms.de/2026/6726-cdk-cross-stack-referenzen)).

A fictional bakery has a data stack (DynamoDB table for orders, S3 bucket for receipts) and an API stack
with a Lambda function that uses both. The example shows what the three reference strengths
`strong`, `weak` and `both` generate, and how to move from `Fn::ImportValue` to `Fn::GetStackOutput`
without running into the “deadly embrace”.

## Files

| Path | Purpose |
| --- | --- |
| `lib/data-stack.ts` | Producer: table and bucket with `RemovalPolicy.RETAIN` |
| `lib/api-stack.ts` | Consumer: Lambda function with environment variables and grants |
| `bin/app.ts` | CDK app wiring both stacks |
| `cdk.json` | Sets `@aws-cdk/core:defaultCrossStackReferences` (start with `strong`) |
| `test/references.test.ts` | Node.js test runner: checks templates for all three strengths |
| `serverless/serverless.yml` | Serverless Framework variant reading outputs with `Fn::GetStackOutput` (long form) |

## Run it

```bash
npm install
npm run build        # type check
npm test             # node:test via tsx
npx cdk synth --quiet
grep -c "Fn::ImportValue" cdk.out/BakeryApi.template.json
```

Migration (needs credentials and a bootstrapped account, try it in a dev account first):

```bash
npx cdk deploy --all                 # strong
# set the context value to "both" in cdk.json
npx cdk deploy --all                 # deployment 1, in every environment
# set it to "weak"
npx cdk diff BakeryData
npx cdk deploy --all                 # deployment 2: exports disappear
# now remove the bucket and its usages, then deploy again
```

Serverless Framework variant (packaging only, no deployment):

```bash
cd serverless
npx serverless package
```

## Tested with

Node.js 22.24, TypeScript 5.9, aws-cdk-lib 2.279.0, aws-cdk CLI 2.1152.0, tsx 4, Serverless Framework 3 for `serverless package` (December 2026).
The deployments were not executed against a real account; templates were checked with `cdk synth`.
