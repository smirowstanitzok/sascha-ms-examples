// src/report-stream.ts
import ExcelJS from 'exceljs';
import type { Writable } from 'node:stream';
import { SHEET_OPTIONS, addTotalRow, setupSheet, toRowValues, type Rental } from './report-layout.ts';

/** Variant 2: streaming. Each row is written and released right away. */
export async function streamReport(
  rentals: AsyncIterable<Rental> | Iterable<Rental>,
  target: Writable,
): Promise<{ rows: number; totalEur: number }> {
  const wb = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: target,
    useStyles: true, // needed for number formats and the header style
    useSharedStrings: false, // inline strings keep memory flat
  });
  wb.creator = 'Bike Rental Reporting';
  const ws = wb.addWorksheet('Rentals', SHEET_OPTIONS);
  setupSheet(ws);
  ws.getRow(1).commit();

  let rows = 0;
  let totalEur = 0;
  for await (const r of rentals) {
    ws.addRow(toRowValues(r)).commit();
    rows += 1;
    totalEur += r.priceEur;
  }
  addTotalRow(ws, rows, totalEur).commit();

  ws.commit();
  await wb.commit();
  return { rows, totalEur };
}
