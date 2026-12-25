# TypeScript subpath imports

Example code for the article **“TypeScript Subpath Imports: Replace Path Aliases with #”**.

- English: https://sascha-ms.de/en/typescript-subpath-imports
- German: https://sascha-ms.de/2026/6739-subpath-imports-typescript

A small Lambda handler for a fictional bookstore that uses `#config`, `#domain/*` and `#lib/*` from the `imports` field in `package.json` instead of `paths` aliases in `tsconfig.json`.

## Files

| File | Purpose |
| --- | --- |
| `package.json` | `imports` field with the three subpath imports, scripts |
| `tsconfig.json` | `moduleResolution: nodenext`, no `paths`, no `baseUrl` |
| `src/handlers/get-book.ts` | Lambda handler that imports via `#config`, `#domain/book`, `#lib/logger` |
| `src/domain/book.ts`, `src/lib/logger.ts`, `src/config.ts` | Modules behind the subpath imports |
| `test/get-book.test.ts` | Tests with `node:test` (type stripping, no build step) |
| `serverless.yml` | Serverless Framework v4, built-in esbuild |
| `infra/app.ts` | AWS CDK alternative with `NodejsFunction` |

## Run it

```bash
npm install
npm run typecheck
npm test
npm run build
node -e "import('./dist/get-book.mjs').then(m => m.handler({ pathParameters: { isbn: '9783000000001' } })).then(console.log)"
npm run synth   # optional: CDK synth without deploying
```

Deploying (`npx serverless deploy` or `npx cdk deploy --app "node infra/app.ts"`) creates real AWS resources and may incur costs.

## Tested with

Node.js 22.24 / 24.24 / 25.9, TypeScript 7.1.2, esbuild 0.28.2, Vitest 5.1.2, aws-cdk-lib 2.279.0, AWS CDK CLI 2.1152.0, Serverless Framework v3 with serverless-esbuild (packaging).
