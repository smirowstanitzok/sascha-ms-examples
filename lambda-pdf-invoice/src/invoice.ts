// src/invoice.ts
export interface InvoiceLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
  vatRate: 7 | 19;
}

export interface Invoice {
  number: string;
  date: string; // ISO date, e.g. 2026-12-10
  customer: { name: string; street: string; city: string };
  lines: InvoiceLine[];
}

export interface Totals {
  netCents: number;
  vatCents: Record<string, number>;
  grossCents: number;
}

const INVOICE_NUMBER = /^[A-Z0-9-]{3,30}$/;

export function validateInvoice(input: unknown): Invoice {
  const inv = input as Invoice;
  if (!inv || typeof inv !== 'object') throw new Error('Body must be a JSON object');
  if (!INVOICE_NUMBER.test(inv.number ?? '')) throw new Error('Invalid invoice number');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inv.date ?? '')) throw new Error('Date must use the format YYYY-MM-DD');
  if (!inv.customer?.name || !inv.customer.street || !inv.customer.city) throw new Error('Customer address incomplete');
  if (!Array.isArray(inv.lines) || inv.lines.length === 0 || inv.lines.length > 200) {
    throw new Error('Between 1 and 200 line items allowed');
  }
  for (const l of inv.lines) {
    if (!l.description || !Number.isInteger(l.quantity) || l.quantity <= 0) throw new Error('Invalid line item');
    if (!Number.isInteger(l.unitPriceCents) || l.unitPriceCents < 0) throw new Error('Price must be given in whole cents');
    if (l.vatRate !== 7 && l.vatRate !== 19) throw new Error('VAT rate must be 7 or 19');
  }
  return inv;
}

export function calculateTotals(lines: InvoiceLine[]): Totals {
  let netCents = 0;
  const vatCents: Record<string, number> = {};
  for (const l of lines) {
    const lineNet = l.quantity * l.unitPriceCents;
    netCents += lineNet;
    vatCents[l.vatRate] = (vatCents[l.vatRate] ?? 0) + lineNet;
  }
  // Calculate VAT per rate on the subtotal and round once
  for (const rate of Object.keys(vatCents)) {
    vatCents[rate] = Math.round((vatCents[rate] * Number(rate)) / 100);
  }
  const grossCents = netCents + Object.values(vatCents).reduce((a, b) => a + b, 0);
  return { netCents, vatCents, grossCents };
}

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
    .format(cents / 100)
    .replace(/\u00a0/g, ' ');
}
