# ESM in Lambda: bundle TypeScript cleanly with esbuild

Example code for the article
[ESM in Lambda: bundle TypeScript cleanly with esbuild](https://sascha-ms.de/en/esm-lambda-typescript-esbuild)
(German version: [ESM in Lambda: TypeScript sauber mit esbuild bündeln](https://sascha-ms.de/2026/6158-esm-in-lambda)).

A small pricing API for a fictional bike rental. The handler is bundled as an ES module (`index.mjs`),
loads a discount from SSM Parameter Store via top-level await during init and uses the CommonJS
package `debug`, which needs a `createRequire` banner in ESM bundles.

## Files

| File | Purpose |
| --- | --- |
| `src/handler.ts` | Lambda handler with top-level await and JSON import attribute |
| `src/pricing.ts` | Pure pricing logic |
| `src/discount.ts` | Loads the discount from Parameter Store |
| `src/tariffs.json` | Tariffs in cents |
| `test/pricing.test.ts` | Unit tests (Node.js test runner) |
| `scripts/build.mjs` | Local esbuild build (`--no-banner` reproduces the "Dynamic require" error) |
| `scripts/smoke.mjs` | Loads the ESM bundle and invokes the handler once |
| `serverless.yml` | Deployment with Serverless Framework v4 |
| `cdk/` + `cdk.json` | Deployment with AWS CDK v2 |

## Run locally

```bash
npm install
npm run typecheck
npm test
node scripts/build.mjs --no-banner && npm run smoke   # fails: Dynamic require of "tty" is not supported
npm run build && npm run smoke                         # 200 {"bike":"ebike","minutes":75,...}
npm run synth                                          # CDK bundles index.mjs
```

## Deploy (choose one)

```bash
serverless deploy      # Serverless Framework v4
npx cdk deploy         # AWS CDK (run npx cdk bootstrap once per account/region)
```

Both variants create the parameter `/bike-rental/discount-percent`, so do not deploy both into the same account and region.

## Tested with

Node.js 22.23, TypeScript 5.9, esbuild 0.28.2, aws-cdk-lib 2.279.0, aws-cdk 2.1151.0, Lambda runtime `nodejs24.x`.
