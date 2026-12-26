# Migrate Lambda to arm64

Example code for the article **Migrate Lambda to arm64: a step-by-step Graviton guide**.

- English: https://sascha-ms.de/en/migrate-lambda-arm64-graviton
- German: https://sascha-ms.de/2026/6825-lambda-arm64-umstellen

A small pricing API for a fictional bike rental that runs on AWS Lambda with arm64 (Graviton), plus two helper scripts for the migration.

## Files

| Path | Purpose |
| --- | --- |
| `src/handler.ts` | Lambda handler, returns the price and `process.arch` |
| `src/handler.test.ts` | Tests with the Node.js test runner |
| `scripts/list-x86-functions.ts` | Lists all functions in the current region that still run on x86_64 |
| `scripts/find-native-modules.ts` | Finds native Node modules (`.node` files, `binding.gyp`) in `node_modules` |
| `serverless.yml` | Serverless Framework service with `architecture: arm64` |
| `cdk/` | The same with AWS CDK, including a `live` alias |
| `Dockerfile` | Container image variant for arm64 |

## Run

```bash
npm install
npm test
npm run typecheck

# Inventory (needs AWS credentials with lambda:ListFunctions)
npm run inventory

# Search for native modules (point it at a production-only install, e.g. after npm ci --omit=dev)
npx tsx scripts/find-native-modules.ts path/to/project/node_modules

# Serverless Framework
serverless deploy

# AWS CDK
cd cdk && npx cdk synth

# Container image for arm64
npm run bundle
docker build --platform linux/arm64 --provenance=false -t bike-quote:arm64 .
```

Expected response of `GET /quote?minutes=90`:

```json
{"minutes":90,"priceCents":700,"arch":"arm64"}
```

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.279, AWS SDK for JavaScript v3 (3.1197), esbuild 0.24.
