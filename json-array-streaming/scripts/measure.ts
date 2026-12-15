// scripts/measure.ts
// Compares memory usage: buffer everything + JSON.parse vs. streaming.
// Usage: node scripts/measure.ts buffered|streamed [file]
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { summarizeOrders } from '../src/summarize.ts';
import { isOrder } from '../src/orders.ts';

const mode = process.argv[2] ?? 'streamed';
const file = process.argv[3] ?? 'export.json';
const started = Date.now();
let orders = 0;

if (mode === 'buffered') {
  // This is what it often looks like: transformToString() or readFile, then JSON.parse
  const text = await readFile(file, 'utf8');
  const data = JSON.parse(text) as { orders: unknown[] };
  orders = data.orders.filter(isOrder).length;
} else {
  const summary = await summarizeOrders(createReadStream(file));
  orders = summary.orders;
}

const peakMb = Math.round(process.resourceUsage().maxRSS / 1024);
const heapMb = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
console.log(JSON.stringify({ mode, orders, peakRssMb: peakMb, heapUsedMbAtEnd: heapMb, seconds: (Date.now() - started) / 1000 }));
