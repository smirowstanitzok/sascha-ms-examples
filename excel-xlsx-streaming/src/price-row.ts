// src/price-row.ts
import { asIsoDate, asNumber, asText, type Plain } from './cell-value.js';

/** One line of the (fictional) supplier price list for the bakery. */
export interface PriceItem {
  sku: string;
  name: string;
  unit: string;
  priceCents: number;
  validFrom: string;
  organic: boolean;
}

export interface RowError {
  rowNumber: number;
  message: string;
}

/** Column names as they appear in the header row (normalized). */
export const COLUMNS = {
  sku: 'item number',
  name: 'description',
  unit: 'unit',
  price: 'price (€)',
  validFrom: 'valid from',
  organic: 'organic',
} as const;

export const REQUIRED_COLUMNS = Object.values(COLUMNS);

/** Checks a row and turns it into a PriceItem, or returns an error. */
export function parsePriceRow(rowNumber: number, cells: Record<string, Plain>): PriceItem | RowError {
  const sku = asText(cells[COLUMNS.sku]);
  const name = asText(cells[COLUMNS.name]);
  const unit = asText(cells[COLUMNS.unit]) ?? 'piece';
  const price = asNumber(cells[COLUMNS.price]);
  const validFrom = asIsoDate(cells[COLUMNS.validFrom]);
  const organicText = (asText(cells[COLUMNS.organic]) ?? 'no').toLowerCase();

  if (!sku || !/^[A-Z]{2}-\d{4}$/.test(sku)) return { rowNumber, message: `Invalid item number: ${sku ?? '(empty)'}` };
  if (!name) return { rowNumber, message: 'Description is missing' };
  if (price === null || price < 0) return { rowNumber, message: `Invalid price: ${String(cells[COLUMNS.price])}` };
  if (!validFrom) return { rowNumber, message: `Invalid date: ${String(cells[COLUMNS.validFrom])}` };
  if (!['yes', 'no', 'x', ''].includes(organicText)) return { rowNumber, message: `Organic must be "Yes" or "No": ${organicText}` };

  return {
    sku,
    name,
    unit,
    priceCents: Math.round(price * 100),
    validFrom,
    organic: organicText === 'yes' || organicText === 'x',
  };
}

export const isRowError = (value: PriceItem | RowError): value is RowError => 'message' in value;
