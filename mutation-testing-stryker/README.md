# Mutation testing with Stryker

Example code for the article **Mutation Testing with Stryker: Test Your Tests with AI**

- English: https://sascha-ms.de/en/mutation-testing-stryker
- German: https://sascha-ms.de/2026/6858-mutation-testing-mit-stryker

A fictional bike rental shop calculates rental prices. The first test file reaches 100% coverage but only a 64.52% mutation score. The sharpened tests in `src/` detect all 31 valid mutants.

## Files

| File | Purpose |
| --- | --- |
| `src/rental-price.ts` | Price calculation (code under test) |
| `src/rental-price.test.ts` | Sharpened Vitest tests (100% mutation score) |
| `docs/first-version.test.ts.txt` | First test file with weak assertions, for comparison |
| `stryker.config.json` | Stryker configuration with Vitest runner and TypeScript checker |
| `scripts/survivors-to-prompt.ts` | Builds an AI prompt from surviving mutants in the JSON report |
| `docs/mutation-tests.yml` | Example GitHub Actions workflow (copy to `.github/workflows/`) |

## Run it

```bash
npm install
npm test                 # Vitest
npm run typecheck        # tsc --noEmit
npm run mutate           # Stryker, report in reports/mutation/mutation.html
npm run mutate:incremental
node scripts/survivors-to-prompt.ts   # writes reports/survivors-prompt.md
```

To see the surviving mutants, copy `docs/first-version.test.ts.txt` over `src/rental-price.test.ts` and run `npm run mutate` again.

## Tested with

Node.js 22.24, @stryker-mutator/core 10.2.0, @stryker-mutator/vitest-runner 10.2.0, @stryker-mutator/typescript-checker 10.2.0, Vitest 5.1.2, TypeScript 5.9.3.
