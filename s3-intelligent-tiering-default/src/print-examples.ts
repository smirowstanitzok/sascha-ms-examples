// src/print-examples.ts
import { estimate } from './break-even.ts';

const examples = [
  { name: 'Damage photos (bike rental)', objects: 2_000_000, sizeKb: 400, share: { frequent: 0.2, infrequent: 0.5, archiveInstant: 0.3 } },
  { name: 'Monthly PDF invoices', objects: 300_000, sizeKb: 2048, share: { frequent: 0.05, infrequent: 0.15, archiveInstant: 0.8 } },
  { name: 'Hot product images', objects: 1_000_000, sizeKb: 1024, share: { frequent: 1, infrequent: 0, archiveInstant: 0 } },
  { name: 'Tiny JSON events', objects: 50_000_000, sizeKb: 3, share: { frequent: 0.1, infrequent: 0.3, archiveInstant: 0.6 } },
];

for (const e of examples) {
  console.log(e.name, estimate(e.objects, e.sizeKb, e.share));
}
