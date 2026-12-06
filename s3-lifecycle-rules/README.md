# S3 lifecycle rules with Serverless Framework and CDK

Example code for the article **S3 lifecycle rules with Serverless Framework and CDK**:

- English: https://sascha-ms.de/en/s3-lifecycle-rules
- German: https://sascha-ms.de/2026/5070-s3-lifecycle-regeln

A fictional city library stores uploads, book scans, exports and logs in one versioned bucket.
Five lifecycle rules expire temporary data, archive scans, delete old versions and abort stuck
multipart uploads. A small TypeScript checker finds typical lifecycle mistakes before they cost money.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Bucket with five lifecycle rules (Serverless Framework v3) |
| `cdk/lib/library-media-stack.ts` | The same bucket with AWS CDK |
| `src/lifecycle-check.ts` | Checks a lifecycle configuration for common mistakes |
| `src/cli.ts` | Command line wrapper, exit code 1 on errors |
| `examples/library-media.json` | The library configuration in S3 API format (no findings) |
| `examples/broken.json` | A deliberately broken configuration |
| `test/lifecycle-check.test.ts` | Vitest tests |

## Run it

```bash
npm install
npm test
npm run typecheck
npx tsx src/cli.ts examples/broken.json --versioning Enabled
```

Check a real bucket:

```bash
aws s3api get-bucket-lifecycle-configuration --bucket <your-bucket> > lifecycle.json
npx tsx src/cli.ts lifecycle.json --versioning "$(aws s3api get-bucket-versioning --bucket <your-bucket> --query Status --output text)"
```

Deploy (creates a real S3 bucket in your account):

```bash
npx serverless@3 deploy --stage dev
# or
npx cdk deploy LibraryMediaStack
```

## Tested with

Node.js 22, TypeScript 7.0, Vitest 5.1, aws-cdk-lib 2.278, Serverless Framework 3.40
(`serverless package` and `cdk synth` produce identical lifecycle rules).
