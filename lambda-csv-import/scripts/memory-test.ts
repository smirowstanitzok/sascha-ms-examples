// scripts/memory-test.ts
// Generates a large CSV as a stream and measures memory during the import.
import { Readable } from 'node:stream';
import { importCsv } from '../src/import-csv.ts';

const ROWS = Number(process.argv[2] ?? 500_000);

async function* generateCsv() {
  yield 'isbn,title,author,year,copies\n';
  for (let i = 0; i < ROWS; i++) {
    yield `978${String(i).padStart(10, '0')},Book ${i},Author ${i % 977},${1950 + (i % 75)},${i % 7}\n`;
  }
}

let maxHeap = 0;
const writer = {
  async write() {
    maxHeap = Math.max(maxHeap, process.memoryUsage().heapUsed);
  },
};

const start = Date.now();
const result = await importCsv(Readable.from(generateCsv()), writer);
console.log({
  rows: result.read,
  written: result.written,
  maxHeapMB: Math.round(maxHeap / 1024 / 1024),
  seconds: (Date.now() - start) / 1000,
});
