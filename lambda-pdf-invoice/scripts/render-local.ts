// scripts/render-local.ts
import { writeFile } from 'node:fs/promises';
import { renderInvoicePdf } from '../src/render-pdf';
import type { Invoice } from '../src/invoice';

const invoice: Invoice = {
  number: 'MR-2026-0042',
  date: '2026-12-10',
  customer: { name: 'Cloverleaf Café', street: '3 Mill Lane', city: '12345 Sample Town' },
  lines: [
    { description: 'Rye bread 1 kg', quantity: 12, unitPriceCents: 420, vatRate: 7 },
    { description: 'Butter pretzel', quantity: 40, unitPriceCents: 95, vatRate: 7 },
    { description: 'Cheesecake (tray)', quantity: 2, unitPriceCents: 2890, vatRate: 7 },
    { description: 'Delivery fee', quantity: 1, unitPriceCents: 500, vatRate: 19 },
  ],
};

const pdf = await renderInvoicePdf(invoice);
await writeFile('invoice.pdf', pdf);
console.log(`invoice.pdf written (${pdf.byteLength} bytes)`);
