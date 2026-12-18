// src/report-buffer.ts
import ExcelJS from 'exceljs';
import { SHEET_OPTIONS, addTotalRow, setupSheet, toRowValues, type Rental } from './report-layout.ts';

/** Variant 1: the whole workbook in memory. Fine for a few thousand rows. */
export async function buildReportBuffer(rentals: Rental[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Bike Rental Reporting';
  wb.created = new Date();
  const ws = wb.addWorksheet('Rentals', SHEET_OPTIONS);
  setupSheet(ws);

  let total = 0;
  for (const r of rentals) {
    ws.addRow(toRowValues(r));
    total += r.priceEur;
  }
  addTotalRow(ws, rentals.length, total);

  const data = await wb.xlsx.writeBuffer();
  return Buffer.from(data);
}
