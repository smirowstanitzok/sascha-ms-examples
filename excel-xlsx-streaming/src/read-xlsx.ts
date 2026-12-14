// src/read-xlsx.ts
import ExcelJS from 'exceljs';
import type { Readable } from 'node:stream';
import { toPlain, type Plain } from './cell-value.js';

export interface ReadOptions {
  /** Name of the worksheet. Without it, the first worksheet is read. */
  sheetName?: string;
  /** Row number of the header row (1-based). */
  headerRow?: number;
  /** Abort if the file has more data rows than this. */
  maxRows?: number;
  /** Columns that must exist in the header row. */
  requiredHeaders?: readonly string[];
}

export interface SheetRow {
  rowNumber: number;
  cells: Record<string, Plain>;
}

/** Makes header names comparable: "Price (€) " -> "price (€)". */
export const normalizeHeader = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Reads an .xlsx file row by row as a stream.
 * Returns each row as an object keyed by the normalized header.
 */
export async function* readXlsxRows(input: string | Readable, options: ReadOptions = {}): AsyncGenerator<SheetRow> {
  const { sheetName, headerRow = 1, maxRows = 100_000, requiredHeaders = [] } = options;
  const reader = new ExcelJS.stream.xlsx.WorkbookReader(input, {
    sharedStrings: 'cache',
    hyperlinks: 'ignore',
    styles: 'cache', // required so that date cells arrive as Date
    worksheets: 'emit',
    entries: 'emit',
  });

  let sheetIndex = 0;
  for await (const worksheet of reader) {
    sheetIndex += 1;
    const name = (worksheet as unknown as { name?: string }).name;
    const wanted = sheetName ? name === sheetName : sheetIndex === 1;
    if (!wanted) {
      for await (const _row of worksheet) { /* skip sheet, but drain the stream */ }
      continue;
    }

    let headers: string[] | undefined;
    let dataRows = 0;
    for await (const row of worksheet) {
      if (row.number < headerRow) continue;
      const values = (row.values as ExcelJS.CellValue[]).map((v) => toPlain(v));
      if (row.number === headerRow) {
        headers = values.map((v) => (v === null ? '' : normalizeHeader(String(v))));
        const missing = requiredHeaders.filter((h) => !headers!.includes(h));
        if (missing.length > 0) throw new Error(`Missing columns: ${missing.join(', ')}`);
        continue;
      }
      if (!headers) throw new Error(`Header row ${headerRow} not found`);
      if (values.every((v) => v === null || v === '')) continue; // blank row

      dataRows += 1;
      if (dataRows > maxRows) throw new Error(`File has more than ${maxRows} data rows`);

      const cells: Record<string, Plain> = {};
      headers.forEach((header, column) => {
        if (header) cells[header] = values[column] ?? null;
      });
      yield { rowNumber: row.number, cells };
    }
    return; // done once the wanted sheet has been read
  }
  throw new Error(sheetName ? `Worksheet "${sheetName}" not found` : 'Workbook contains no worksheet');
}
