// scripts/measure.ts
// Usage: npx tsx scripts/measure.ts <memory|stream> <rows>
import { createWriteStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { buildReportBuffer } from '../src/report-buffer.ts';
import { streamReport } from '../src/report-stream.ts';
import { sampleRentals } from '../src/sample-data.ts';

const mode = process.argv[2] ?? 'stream';
const rows = Number(process.argv[3] ?? 100_000);
const started = Date.now();

if (mode === 'memory') {
  await writeFile('measurement.xlsx', await buildReportBuffer([...sampleRentals(rows)]));
} else {
  await streamReport(sampleRentals(rows), createWriteStream('measurement.xlsx'));
}

const peakMb = Math.round(process.resourceUsage().maxRSS / 1024);
console.log(`${mode}: ${rows} rows, peak ${peakMb} MB RSS, ${Date.now() - started} ms`);
