// scripts/generate-loans.ts
// Generates a test file with fictional loans: npx tsx scripts/generate-loans.ts 500000 loans.ndjson
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';

const count = Number(process.argv[2] ?? 500_000);
const file = process.argv[3] ?? 'loans.ndjson';
const titles = ['Momo', 'Krabat', 'Die unendliche Geschichte', 'Emil und die Detektive', 'Der kleine Prinz'];

const out = createWriteStream(file);
for (let i = 0; i < count; i++) {
  const loan = {
    loanId: `L-${i}`,
    memberId: `M-${i % 5000}`,
    title: titles[i % titles.length],
    borrowedAt: '2026-11-03',
    returnedAt: i % 3 === 0 ? null : '2026-11-24',
    note: 'x'.repeat(120), // makes the lines a bit more realistic
  };
  if (!out.write(JSON.stringify(loan) + '\n')) await once(out, 'drain');
}
out.end();
await once(out, 'finish');
console.log(`Wrote ${count} loans to ${file}`);
