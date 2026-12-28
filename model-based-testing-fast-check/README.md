# Model-based testing with fast-check in TypeScript

Example code for the article:

- English: [Model-based Testing with fast-check in TypeScript](https://sascha-ms.de/en/model-based-testing-fast-check)
- German: [Model-based Testing mit fast-check in TypeScript](https://sascha-ms.de/2026/6918-model-based-testing)

A small lending desk for a fictional city library (`LendingDesk`) is tested with `fc.commands` and `fc.modelRun` against a deliberately simple model.

## Files

| File | Purpose |
| --- | --- |
| `src/library.ts` | Fixed lending desk |
| `src/library-with-bugs.ts` | First version with the two bugs from the article |
| `test/model.ts` | Simple model made of plain objects and arrays |
| `test/commands.ts` | Commands `AddCopy`, `Borrow`, `GiveBack`, `Reserve` |
| `test/library.model.test.ts` | Model-based test with `fc.commands` and `fc.modelRun` |
| `test/library.examples.test.ts` | Shrunk counterexamples as regression tests |
| `test/library.async.test.ts` | Async variant with `fc.asyncModelRun` |

## Run

```bash
npm install
npm run typecheck
npm test
```

To watch fast-check find the bugs, change the import in `test/library.model.test.ts` from `../src/library.js` to `../src/library-with-bugs.js` and run `npm test` again.

Tested with Node.js 22, fast-check 5.0.1, @fast-check/vitest 0.6.2, Vitest 5.1.2 and TypeScript 7.1.2.
