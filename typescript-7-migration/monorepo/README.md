# TypeScript 7 migration in a monorepo

Part of the example for the article:

- English: https://sascha-ms.de/en/typescript-7-migration-lambda-cdk
- German: https://sascha-ms.de/2026/2670-typescript-7-migration

A made-up bike rental split into npm workspaces: a shared pricing package and two services, all inheriting from one `tsconfig.base.json` and checked with project references (`tsc --build`).

## Files

| File | Purpose |
| --- | --- |
| `tsconfig.base.json` | Shared, TypeScript 7 compatible options (`bundler`, `types: ["node"]`, `composite`) |
| `tsconfig.json` | Solution file that only lists the project references |
| `packages/shared` | Pricing logic used by both services |
| `services/rental-api`, `services/billing` | Lambda handler and invoice logic |
| `scripts/ts7-check-tree.ts` | Follows `references` and `extends` chains and groups TypeScript 7 pitfalls by the file you have to fix |
| `scripts/ts7-check.ts` | Copy of the single-file checker from the parent folder |
| `examples/old-base` | Old base config that triggers the checker |
| `test/ts7-check-tree.test.ts` | Tests with the Node.js test runner |

## Run it

```bash
npm install
npm run ts7:check                                   # migrated monorepo: no findings
npx tsx scripts/ts7-check-tree.ts examples/old-base/tsconfig.json
npm run typecheck                                   # tsc --build with TypeScript 7
npm run typecheck:ci                                # fixed --checkers/--builders for CI
npm test
```

## Tested with

Node.js 22, typescript 7.0.2, tsx 4.23.15, @types/node 24 (December 2026).
