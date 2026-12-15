# Validate CSV with Zod and Valibot in TypeScript

Code from the article **[Validate CSV with Zod and Valibot in TypeScript](https://sascha-ms.de/en/validate-csv-zod-valibot)** ([German version](https://sascha-ms.de/2026/5818-csv-validieren-zod-valibot)).

A small command-line tool that reads an Excel CSV (UTF-8, semicolon) as a stream, checks every row with a Zod or Valibot schema and writes an error report that Excel opens correctly: line number as in Excel, column header as in the file, original value and a message that says what to do. Rules across two columns (e-bikes need a battery size, other bikes must not have one) still fire when the row has other errors.

## Files

| File | Purpose |
| --- | --- |
| `src/columns.ts` | Maps the business team's column headers to internal field names and back |
| `src/values.ts` | Converts European amounts (`1.249,00`) and dates (`31.03.2026`) |
| `src/types.ts` | Shared types and the `RowValidator` contract |
| `src/schema-zod.ts` | Schema with custom messages and a two-column rule (`refine` with `when`) |
| `src/schema-valibot.ts` | Same rules with Valibot (`partialCheck` with `forward`) |
| `src/validate.ts` | Streams the CSV with csv-parse and collects errors with Excel line numbers |
| `src/report.ts` | Writes the error report with BOM, semicolons and Windows line endings |
| `src/cli.ts` | Command-line entry point |
| `test/validate.test.ts` | Runs the same tests against both schemas (Node.js test runner) |
| `data/bikes.csv` | Sample file with two valid and four faulty rows |

## Run it

```bash
npm install
npm run check
npm test
node src/cli.ts data/bikes.csv
node src/cli.ts data/bikes.csv valibot
```

The last two commands print a summary and write `data/bikes-errors.csv`.

Requires Node.js 22.18 or newer (TypeScript files run directly via type stripping). For German default messages use `z.config(z.locales.de())` in Zod, and `import '@valibot/i18n/de'` plus `v.setGlobalConfig({ lang: 'de' })` in Valibot.

Tested with Zod 4.6.7, Valibot 1.6.0, csv-parse 7.0.3, csv-stringify 6.9.0, TypeScript 7.0.2 and Node.js 22.23.
