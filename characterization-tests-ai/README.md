# Characterization tests with AI

Example code for the article **Characterization Tests with AI: Refactor Legacy Code Safely**.

- English: https://sascha-ms.de/en/characterization-tests-ai
- German: https://sascha-ms.de/2026/6776-charakterisierungstests-mit-ki

A fictional bike rental has a grown `calcPrice` function without tests. The example records its
current behavior as a golden master (792 input combinations), then checks a refactored version
against it. The AI skill only suggests inputs, it never writes expected values.

## Files

| File | Purpose |
| --- | --- |
| `src/types.ts` | Types for a rental request |
| `src/legacy/rental-price.ts` | The legacy function (behavior to pin down) |
| `src/rental-price.ts` | Refactored version with the same results |
| `test/combinations.ts` | Cartesian product of all input values |
| `test/record.ts` | Calls a function for every input and writes one line per result |
| `test/rental-price.characterization.test.ts` | Golden master for the legacy code, direct comparison for the refactoring |
| `.claude/skills/characterize/SKILL.md` | Claude Code skill: suggests inputs and findings, no expected values |
| `vitest.config.ts` | Coverage limited to `src` |

## Run

```bash
npm install
npm test            # first run writes test/__golden__/rental-price.txt
npm test            # later runs compare against it
npm run coverage    # coverage report for src (text + HTML in coverage/)
npm run typecheck
```

Commit `test/__golden__/rental-price.txt` after the first run and review it like code.

To see the safety net in action, remove the `default:` line in `src/rental-price.ts` and run
`npm test` again: the refactoring test fails for the unknown bike type `tandem`.

## Tested with

Node.js 22, Vitest 5.1.2, @vitest/coverage-v8 5.1.2, TypeScript 7.1.2
