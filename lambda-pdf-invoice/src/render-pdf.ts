// src/render-pdf.ts
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';
import { Invoice, calculateTotals, formatEuro } from './invoice';

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 50;
const ACCENT = rgb(0.976, 0.451, 0.086);

// Standard fonts only know WinAnsi: umlauts and € work, emojis do not
export function toWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u20AC\u2013\u2014\u2026]/gu, '?');
}

export async function renderInvoicePdf(invoice: Invoice): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${invoice.number}`);
  doc.setCreator('Morning Glow Bakery – invoice service');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage(A4);
  let y = drawHeader(page, invoice, font, bold);

  const cols = { desc: MARGIN, qty: 330, price: 400, sum: 545 };
  const drawTableHead = () => {
    text(page, 'Item', cols.desc, y, bold, 10);
    textRight(page, 'Qty', cols.qty + 30, y, bold, 10);
    textRight(page, 'Unit price', cols.price + 70, y, bold, 10);
    textRight(page, 'Total', cols.sum, y, bold, 10);
    y -= 8;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: cols.sum, y }, thickness: 0.8, color: ACCENT });
    y -= 16;
  };
  drawTableHead();

  for (const line of invoice.lines) {
    if (y < 140) {
      // Start a new page once space for items and the totals block runs low
      page = doc.addPage(A4);
      y = A4[1] - MARGIN;
      text(page, `Invoice ${invoice.number} (continued)`, MARGIN, y, bold, 11);
      y -= 30;
      drawTableHead();
    }
    text(page, truncate(line.description, font, 10, 270), cols.desc, y, font, 10);
    textRight(page, String(line.quantity), cols.qty + 30, y, font, 10);
    textRight(page, formatEuro(line.unitPriceCents), cols.price + 70, y, font, 10);
    textRight(page, formatEuro(line.quantity * line.unitPriceCents), cols.sum, y, font, 10);
    y -= 16;
  }

  const totals = calculateTotals(invoice.lines);
  y -= 10;
  textRight(page, `Net: ${formatEuro(totals.netCents)}`, cols.sum, y, font, 10);
  for (const [rate, cents] of Object.entries(totals.vatCents)) {
    y -= 15;
    textRight(page, `plus ${rate} % VAT: ${formatEuro(cents)}`, cols.sum, y, font, 10);
  }
  y -= 20;
  textRight(page, `Total due: ${formatEuro(totals.grossCents)}`, cols.sum, y, bold, 12);

  const pages = doc.getPages();
  pages.forEach((p, i) => {
    text(p, `Page ${i + 1} of ${pages.length}`, MARGIN, 30, font, 8);
  });

  return doc.save();
}

function drawHeader(page: PDFPage, inv: Invoice, font: PDFFont, bold: PDFFont): number {
  const [w, h] = A4;
  page.drawRectangle({ x: 0, y: h - 70, width: w, height: 70, color: rgb(0.043, 0.071, 0.141) });
  text(page, 'Morning Glow Bakery', MARGIN, h - 45, bold, 18, rgb(1, 1, 1));
  let y = h - 120;
  for (const l of [inv.customer.name, inv.customer.street, inv.customer.city]) {
    text(page, l, MARGIN, y, font, 11);
    y -= 15;
  }
  text(page, `Invoice ${inv.number}`, MARGIN, y - 25, bold, 16);
  textRight(page, `Date: ${inv.date.split('-').reverse().join('.')}`, w - MARGIN, h - 120, font, 11);
  return y - 65;
}

function text(page: PDFPage, s: string, x: number, y: number, font: PDFFont, size: number, color = rgb(0.1, 0.1, 0.1)) {
  page.drawText(toWinAnsi(s), { x, y, size, font, color });
}

function textRight(page: PDFPage, s: string, right: number, y: number, font: PDFFont, size: number) {
  const safe = toWinAnsi(s);
  text(page, safe, right - font.widthOfTextAtSize(safe, size), y, font, size);
}

function truncate(s: string, font: PDFFont, size: number, maxWidth: number): string {
  let out = toWinAnsi(s);
  while (out.length > 1 && font.widthOfTextAtSize(out, size) > maxWidth) out = out.slice(0, -2) + '…';
  return out;
}
