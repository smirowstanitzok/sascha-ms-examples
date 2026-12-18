// test/report.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import ExcelJS from 'exceljs';
import { buildReportBuffer } from '../src/report-buffer.ts';
import { streamReport } from '../src/report-stream.ts';
import { sampleRentals } from '../src/sample-data.ts';

async function load(buf: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  return wb.getWorksheet('Rentals')!;
}

test('in-memory report has header, data rows and a total formula', async () => {
  const ws = await load(await buildReportBuffer([...sampleRentals(10)]));
  assert.equal(ws.getCell('A1').value, 'Rental');
  assert.equal(ws.rowCount, 12); // header + 10 rows + total
  const total = ws.getCell('F12').value as ExcelJS.CellFormulaValue;
  assert.equal(total.formula, 'SUM(F2:F11)');
  assert.equal(ws.getCell('F2').numFmt, '#,##0.00 "€"');
});

test('dates keep their UTC time', async () => {
  const ws = await load(await buildReportBuffer([...sampleRentals(1)]));
  const start = ws.getCell('D2').value as Date;
  assert.equal(start.toISOString(), '2026-12-01T06:00:00.000Z');
});

test('streamed report has the same content as the in-memory one', async () => {
  const out = new PassThrough();
  const [summary, data] = await Promise.all([streamReport(sampleRentals(250), out), buffer(out)]);
  assert.equal(summary.rows, 250);
  const ws = await load(data);
  assert.equal(ws.rowCount, 252);
  assert.equal(ws.getCell('A252').value, 'Total');
  assert.equal(ws.views[0]?.state, 'frozen');
});
