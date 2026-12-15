// scripts/generate-export.ts
// Creates a test export in the format of the (fictional) ticket shop partner.
// Usage: node scripts/generate-export.ts [count] [file]
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';

const count = Number(process.argv[2] ?? 500_000);
const file = process.argv[3] ?? 'export.json';
const out = createWriteStream(file);

async function write(text: string): Promise<void> {
  if (!out.write(text)) await once(out, 'drain');
}

await write(`{"exportedAt":"${new Date().toISOString()}","source":"partner-portal","orders":[`);
for (let i = 0; i < count; i++) {
  const order = {
    orderId: `o-${i}`,
    eventId: `ev-${i % 40}`,
    tickets: 1 + (i % 4),
    totalCents: (1 + (i % 4)) * 2900,
    customer: { email: `customer${i}@example.org`, city: 'Sampletown' },
    seats: Array.from({ length: 1 + (i % 4) }, (_, s) => `R${i % 30}-P${s + 1}`),
    note: 'Please leave at the box office',
  };
  await write((i > 0 ? ',' : '') + JSON.stringify(order));
}
await write(']}');
out.end();
await once(out, 'finish');
console.log(`Wrote ${count} orders to ${file}`);
