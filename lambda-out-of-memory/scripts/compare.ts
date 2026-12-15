// scripts/compare.ts
// Compares memory usage: npx tsx scripts/compare.ts buffered|streamed loans.ndjson
import { createReadStream, createWriteStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { convertLoans } from '../src/convert.js';
import { CSV_HEADER, loanToCsvRow, type Loan } from '../src/csv.js';
import { snapshot } from '../src/memory.js';

const mode = process.argv[2];
const file = process.argv[3] ?? 'loans.ndjson';

if (mode === 'buffered') {
  const text = await readFile(file, 'utf8');
  const loans = text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as Loan);
  await writeFile('report-buffered.csv', [CSV_HEADER, ...loans.map(loanToCsvRow)].join('\n'));
} else if (mode === 'streamed') {
  await convertLoans(createReadStream(file), createWriteStream('report-streamed.csv'));
} else {
  throw new Error('Usage: compare.ts buffered|streamed <file>');
}
console.log(`${mode}: peak RSS ${snapshot().peakRssMb} MB`);
