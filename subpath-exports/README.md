# Subpath exports in package.json: multiple entry points

Example code for the article
[Subpath exports in package.json: multiple entry points](https://sascha-ms.de/en/package-json-subpath-exports)
(German version: [Subpath Exports in package.json: mehrere Einstiegspunkte](https://sascha-ms.de/2026/6694-subpath-exports-package-json)).

A made-up package `@buchladen/isbn-kit` that ships several entry points via the `exports` field:

| Import | Content |
| --- | --- |
| `@buchladen/isbn-kit` | Validate ISBN-10/ISBN-13, convert ISBN-10 to ISBN-13 |
| `@buchladen/isbn-kit/errors` | `IsbnError`, error codes, `isIsbnError` type guard |
| `@buchladen/isbn-kit/testing` | Sample ISBNs and a reproducible generator for tests |
| `@buchladen/isbn-kit/locales/*` | Error messages (`de`, `en`) via a subpath pattern |
| `@buchladen/isbn-kit/internal/*` | Blocked with `null` |

## Files

- `src/` – TypeScript sources (`internal/` stays private)
- `tsdown.config.ts` – builds all entry points as ESM and CommonJS with type declarations
- `package.json` – the `exports` field with subpaths, a pattern and a `null` entry
- `test/isbn.test.ts` – unit tests (Vitest)
- `test/smoke.mjs`, `test/smoke.cjs` – load every entry point via the package name (self-reference)

## Run it

```bash
npm install
npm run check
```

`npm run check` runs the type check, unit tests, build, smoke tests, publint and attw
(`--profile node16 --include-entrypoints ./locales/de ./locales/en`).

Tested with Node.js 22.24, TypeScript 7.1.2, tsdown 0.23.12, publint 0.3.25,
@arethetypeswrong/cli 0.18.6 and Vitest 5.1.2.
