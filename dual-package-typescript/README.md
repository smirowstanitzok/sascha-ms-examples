# Dual package with TypeScript: ship ESM and CommonJS

Example code for the article
[Dual package with TypeScript: ship ESM and CommonJS](https://sascha-ms.de/en/dual-package-typescript)
(German version: [Dual Package mit TypeScript: ESM und CommonJS ausliefern](https://sascha-ms.de/2026/6573-dual-package-typescript)).

A tiny, made-up ISBN library for a bookshop (`@buchladen/isbn-kit`) that is built with
[tsdown](https://tsdown.dev/) as ES module **and** CommonJS, with separate type files per format,
`module-sync` in `exports`, and automatic checks with smoke tests, [publint](https://publint.dev/)
and [attw](https://arethetypeswrong.github.io/).

## Files

| File | Purpose |
| --- | --- |
| `src/index.ts` | Library source: `normalizeIsbn`, `isValidIsbn10`, `isValidIsbn13`, `toIsbn13`, `IsbnError` |
| `tsdown.config.ts` | Builds `dist/index.mjs`, `dist/index.cjs`, `dist/index.d.mts`, `dist/index.d.cts` |
| `tsconfig.json` | Type checking only (`module: nodenext`, `isolatedDeclarations`) |
| `package.json` | `exports` with `module-sync`, `import` and `require`, scripts |
| `test/isbn.test.ts` | Vitest unit tests against the source |
| `test/smoke.mjs` / `test/smoke.cjs` | Load the built package as ESM and as CommonJS |
| `test/hazard.mjs` | Shows the dual package hazard (`instanceof` across ESM and CJS copies) |

## Run it

```bash
npm install
npm run check        # typecheck, unit tests, build, smoke tests, publint, attw
npm run hazard       # prints whether ESM and CJS share the same IsbnError class
node --no-experimental-require-module test/hazard.mjs   # simulates Lambda nodejs22.x/24.x
```

`npm run smoke` runs the CommonJS smoke test a second time with
`--no-experimental-require-module`, the flag AWS Lambda sets on Node.js 20, 22 and 24.

## Tested with

Node.js 22.24, npm 10.9, TypeScript 7.1.2, tsdown 0.23.11, publint 0.3.25,
@arethetypeswrong/cli 0.18.6, Vitest 5.1.2 (December 2026).
