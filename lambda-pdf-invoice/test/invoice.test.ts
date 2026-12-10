// test/invoice.test.ts
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { calculateTotals, formatEuro, validateInvoice, type Invoice } from '../src/invoice';
import { renderInvoicePdf, toWinAnsi } from '../src/render-pdf';

const base: Invoice = {
  number: 'MR-2026-0001',
  date: '2026-12-10',
  customer: { name: 'Cloverleaf Café', street: '3 Mill Lane', city: '12345 Sample Town' },
  lines: [
    { description: 'Butter pretzel', quantity: 3, unitPriceCents: 95, vatRate: 7 },
    { description: 'Delivery fee', quantity: 1, unitPriceCents: 500, vatRate: 19 },
  ],
};

describe('calculateTotals', () => {
  it('calculates VAT separately per rate', () => {
    const t = calculateTotals(base.lines);
    expect(t.netCents).toBe(785);
    expect(t.vatCents).toEqual({ '7': 20, '19': 95 });
    expect(t.grossCents).toBe(900);
  });

  it('formats amounts the German way', () => {
    expect(formatEuro(123456)).toBe('1.234,56 €');
  });
});

describe('validateInvoice', () => {
  it('rejects fractional cent amounts', () => {
    const bad = { ...base, lines: [{ ...base.lines[0], unitPriceCents: 0.95 }] };
    expect(() => validateInvoice(bad)).toThrow(/whole cents/);
  });

  it('rejects paths in the invoice number', () => {
    expect(() => validateInvoice({ ...base, number: '../secret' })).toThrow(/invoice number/);
  });
});

describe('renderInvoicePdf', () => {
  it('creates a valid PDF with umlauts', async () => {
    const bytes = await renderInvoicePdf(base);
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toBe('Invoice MR-2026-0001');
  });

  it('splits long invoices across several pages', async () => {
    const lines = Array.from({ length: 80 }, (_, i) => ({ ...base.lines[0], description: `Bread roll no. ${i + 1}` }));
    const doc = await PDFDocument.load(await renderInvoicePdf({ ...base, lines }));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });

  it('replaces characters Helvetica does not know', () => {
    expect(toWinAnsi('Cake 🎂 “tasty”')).toBe('Cake ? "tasty"');
  });
});
