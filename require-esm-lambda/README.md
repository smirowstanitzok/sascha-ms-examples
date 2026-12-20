# Fix ERR_REQUIRE_ESM: require(esm) in Node.js and Lambda

Example code for the article [Fix ERR_REQUIRE_ESM: require(esm) in Node.js and Lambda](https://sascha-ms.de/en/fix-err-require-esm-lambda) ([German version](https://sascha-ms.de/2026/6194-err-require-esm-beheben)).

A fictional bike rental shop calculates rental prices with a small ESM-only package. The tests reproduce the Lambda behavior on Node.js 22/24 (`--no-experimental-require-module`) locally and show which fixes work.

## Files

| File | Purpose |
| --- | --- |
| `packages/rental-price/` | ESM-only package (`"type": "module"`, no CommonJS build) |
| `packages/tariff-config/` | ESM package with top-level await (cannot be loaded with `require()`) |
| `src/handler-require.ts` | CommonJS handler, compiled to `require()` |
| `src/handler-import.ts` | CommonJS handler with a cached dynamic `import()` |
| `src/handler-tla.ts` | Wrong on purpose: requires the top-level-await package |
| `src/check.ts` | Reports `process.features.require_module`, `execArgv` and `NODE_OPTIONS` |
| `test/require-esm.test.ts` | Runs the handlers with and without the Lambda flag |
| `test/bundle.test.ts` | Bundles the handler with esbuild and runs it with the Lambda flag |
| `serverless.yml` | Serverless Framework v4 service (bundled with esbuild) |

## Run

```bash
npm install
npm test
```

Expected: 6 passing tests. Requires Node.js 22.12 or later.

Deploy (optional, needs AWS credentials and Serverless Framework v4):

```bash
npx serverless deploy
npx serverless invoke -f runtimeCheck
```

## Tested with

Node.js 22.23.5, TypeScript 5.9.3, esbuild 0.28.2, @types/node 22.19.3. `serverless.yml` was validated as YAML, not deployed.
