# Parse Excel CSV in Node.js: encoding, semicolons, commas

Example code for the article:

- English: https://sascha-ms.de/en/parse-excel-csv-nodejs
- German: https://sascha-ms.de/2026/5639-excel-csv-einlesen

Reads CSV files exported by a German Excel: detects UTF-8 vs. Windows-1252, finds the delimiter (`;`, `,`, tab or a `sep=` line), parses German numbers, dates and Excel serial numbers, restores leading zeros and reports invalid rows with their line number. Also writes CSV files that Excel opens correctly (UTF-8 with BOM, semicolon, formula protection).

## Files

| File | Purpose |
| --- | --- |
| `src/encoding.ts` | Encoding detection and `ExcelTextDecoder` transform stream |
| `src/delimiter.ts` | Delimiter detection and `sep=` hint |
| `src/values.ts` | German numbers, dates, Excel serial numbers, leading zeros |
| `src/import.ts` | Streaming import of the sample price list with per-row validation |
| `src/export.ts` | CSV export for Excel with CSV-injection protection |
| `src/make-sample.ts` | Writes a Windows-1252 and a UTF-8 sample file to `data/` |
| `src/demo.ts` | Imports a file and prints the report |
| `test/*.test.ts` | 22 tests with `node:test` |

## Run

Requires Node.js 22.18 or newer (type stripping, no build step).

```bash
npm install
npm run typecheck
npm test
node src/make-sample.ts
node src/demo.ts data/price-list-ansi.csv
```

The sample CSV intentionally keeps German column names and item names, because it simulates an export from a German Excel.

Tested with Node.js 22.23, TypeScript 7.0.2 and csv-parse 7.0.3.
