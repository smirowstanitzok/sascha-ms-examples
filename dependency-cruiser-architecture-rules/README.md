# dependency-cruiser rules: enforce architecture in CI

Example code for the article [dependency-cruiser rules: enforce architecture in CI](https://sascha-ms.de/en/dependency-cruiser-rules) (German version: [Architekturregeln mit dependency-cruiser im CI prüfen](https://sascha-ms.de/2026/5861-architekturregeln-dependency-cruiser)).

A small TypeScript project for a fictional city library ("extend a loan"), built with ports and adapters, plus a dependency-cruiser configuration that enforces four architecture rules:

1. `domain-stays-pure` – the domain only imports domain files
2. `application-without-infrastructure` – use cases know only domain and ports
3. `adapters-stay-apart` – no adapter imports another adapter (group matching with `$1`)
4. `only-composition-wires` – only `src/composition.ts` imports the driven adapters

## Files

| Path | Purpose |
| --- | --- |
| `.dependency-cruiser.cjs` | architecture rules and general rules |
| `src/domain/loan.ts` | business rules |
| `src/application/` | ports and use case |
| `src/adapters/` | DynamoDB, EventBridge, clock and HTTP (Lambda handler) adapters |
| `src/composition.ts` | composition root |
| `test/extend-loan.test.ts` | use case tests with in-memory adapters |
| `ci/architecture.yml` | GitHub Actions workflow – copy it to `.github/workflows/` in your project |

## Run it

```bash
npm install
npm run typecheck
npm test
npm run arch          # check the architecture rules
npm run arch:graph    # write a Mermaid graph to architecture.mmd
npx depcruise --info  # the "typescript" row must show a check mark
```

To see the rules fire, add `import { randomUUID } from 'node:crypto';` to `src/domain/loan.ts` and run `npm run arch` again.

## Important: TypeScript version

dependency-cruiser cannot use TypeScript 7.0 – it then reads no `.ts` file and still reports "no dependency violations". TypeScript 7.1 (stable on npm since December 17, 2026) works again, so this example now uses TypeScript 7.1.2. TypeScript 6.0 works as well. If you upgrade an existing project, check with `npm ls typescript` that your lockfile no longer pins 7.0.

## Tested with

- Node.js 22.23
- dependency-cruiser 18.9.1
- TypeScript 7.1.2 (also tested with 6.0.3)
- tsx 4.23
