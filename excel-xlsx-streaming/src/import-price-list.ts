// src/import-price-list.ts
import type { Readable } from 'node:stream';
import { readXlsxRows } from './read-xlsx.js';
import { isRowError, parsePriceRow, REQUIRED_COLUMNS, type PriceItem, type RowError } from './price-row.js';

export interface ImportResult {
  items: PriceItem[];
  errors: RowError[];
}

/** Reads the price list and separates valid rows from faulty ones. */
export async function importPriceList(input: string | Readable, maxRows = 50_000, headerRow = 2): Promise<ImportResult> {
  const result: ImportResult = { items: [], errors: [] };
  const seen = new Set<string>();

  for await (const { rowNumber, cells } of readXlsxRows(input, { headerRow, maxRows, requiredHeaders: REQUIRED_COLUMNS })) {
    const parsed = parsePriceRow(rowNumber, cells);
    if (isRowError(parsed)) {
      result.errors.push(parsed);
    } else if (seen.has(parsed.sku)) {
      result.errors.push({ rowNumber, message: `Duplicate item number: ${parsed.sku}` });
    } else {
      seen.add(parsed.sku);
      result.items.push(parsed);
    }
  }
  return result;
}
