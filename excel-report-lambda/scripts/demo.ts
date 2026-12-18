// scripts/demo.ts
import { createWriteStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { buildReportBuffer } from '../src/report-buffer.ts';
import { streamReport } from '../src/report-stream.ts';
import { sampleRentals } from '../src/sample-data.ts';

await writeFile('rentals-small.xlsx', await buildReportBuffer([...sampleRentals(500)]));
const result = await streamReport(sampleRentals(50_000), createWriteStream('rentals-large.xlsx'));
console.log('Small report: rentals-small.xlsx');
console.log(`Large report: rentals-large.xlsx (${result.rows} rows, €${result.totalEur.toFixed(2)})`);
