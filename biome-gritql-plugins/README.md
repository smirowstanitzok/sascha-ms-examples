# Biome GritQL plugins: custom lint rules for Lambda

Example project for the article **Biome GritQL plugins: custom lint rules for Lambda**:

- English: https://sascha-ms.de/en/biome-gritql-plugins-lambda
- German: https://sascha-ms.de/2027/7609-biome-gritql-plugins

Four GritQL rules for a fictional bike rental Lambda project, plus automated tests for the rules.

## Files

| Path | Purpose |
| --- | --- |
| `plugins/no-aws-sdk-v2.grit` | reports `import`, `require()` and `import()` of the deprecated `aws-sdk` v2 |
| `plugins/no-client-in-handler.grit` | warns when an SDK client (`new …Client()`) is created inside the exported handler |
| `plugins/no-console-log.grit` | forbids `console.log` in handlers |
| `plugins/no-pretty-json.grit` | rewrites `JSON.stringify(x, null, 2)` to compact JSON (safe fix) |
| `biome.json` | registers the plugins, limited to folders with `includes` |
| `src/` | a clean handler and a tiny JSON logger |
| `plugin-tests/` | fixtures, a separate fixture config and `node:test` tests for the rules |

## Run it

```bash
npm install
npm run lint          # Biome lint incl. plugins
npm run test:plugins  # tests for the GritQL rules
npm run ci            # biome ci + plugin tests
npx biome inspect plugins
```

Requires Node.js 22.18 or newer (built-in TypeScript type stripping for the tests).

## Tested with

- @biomejs/biome 2.6.12
- Node.js 22.24.0
- TypeScript 7.1.2
