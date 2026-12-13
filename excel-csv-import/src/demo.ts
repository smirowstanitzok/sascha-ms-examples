// src/demo.ts
import { createReadStream } from 'node:fs';
import { importPriceList } from './import.ts';

const file = process.argv[2] ?? 'data/price-list-ansi.csv';
const report = await importPriceList(createReadStream(file));

console.log(`File: ${file}`);
console.log(`Encoding: ${report.encoding}, delimiter: ${JSON.stringify(report.delimiter)}`);
console.table(report.items);
for (const row of report.rejected) {
  console.log(`Line ${row.line}: ${row.errors.join('; ')}`);
}
