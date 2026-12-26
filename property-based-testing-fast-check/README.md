# Property-based testing with fast-check in TypeScript

Example code for the article:

- English: [Property-Based Testing with fast-check in TypeScript](https://sascha-ms.de/en/property-based-testing-fast-check)
- German: [Property-based Testing mit fast-check in TypeScript](https://sascha-ms.de/2026/6788-property-based-testing-fast-check)

A fictional city library: a pagination cursor for DynamoDB keys, late fees and ISBN normalization, each tested with properties instead of (only) examples.

## Files

| File | Purpose |
| --- | --- |
| `src/pagination.ts` | `encodeCursor`/`decodeCursor` (UTF-8 + base64url) and `splitIntoPages` |
| `src/fees.ts` | Late fee in cents with grace period and cap |
| `src/isbn.ts` | ISBN normalizer |
| `test/pagination.test.ts` | Round trip, URL-safe invariant, "never crashes unexpectedly" |
| `test/fees.test.ts` | Examples plus invariant, monotonicity and an oracle |
| `test/isbn.test.ts` | Idempotence with a custom generator |
| `vitest.setup.ts` | More runs in CI (`CI=1`) |

## Run

```bash
npm install
npm test
CI=1 npm test
npm run typecheck
```

## Tested versions

Node.js 22.24, fast-check 5.0.1, @fast-check/vitest 0.6.2, Vitest 5.1.2, TypeScript 7.1.2 (December 2026). fast-check 5 requires Node.js 22.12 or newer.
