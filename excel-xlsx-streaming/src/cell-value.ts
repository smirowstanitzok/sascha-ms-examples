// src/cell-value.ts
import type { CellValue } from 'exceljs';

/** What a cell becomes after normalization: only simple types. */
export type Plain = string | number | boolean | Date | null;

/**
 * Turns the different exceljs cell types into simple values:
 * formula -> result, rich text -> plain text, hyperlink -> text,
 * error cells (#N/A, #DIV/0!) -> null.
 */
export function toPlain(value: CellValue | undefined): Plain {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value;
  if (typeof value !== 'object') return value;

  if ('richText' in value) return value.richText.map((part) => part.text).join('');
  if ('error' in value) return null;
  if ('hyperlink' in value) return value.text ?? value.hyperlink;
  if ('result' in value) return toPlain(value.result as CellValue);
  if ('formula' in value || 'sharedFormula' in value) return null; // formula without a cached result
  return null;
}

/** Text from a cell, trimmed. Empty strings become null. */
export function asText(value: Plain): string | null {
  if (value === null) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value).trim();
  return text === '' ? null : text;
}

/** Number from a cell. Also accepts text such as "1.234,50" or "2,5". */
export function asNumber(value: Plain): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().replace(/\s|€/g, '');
  if (cleaned === '') return null;
  const normalized = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

const EXCEL_EPOCH_MS = Date.UTC(1899, 11, 30);

/**
 * Date from a cell as an ISO date (YYYY-MM-DD).
 * Accepts Date objects, Excel serial numbers and text such as "15.01.2027".
 */
export function asIsoDate(value: Plain): string | null {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number' && value > 0 && value < 2958466) {
    return new Date(EXCEL_EPOCH_MS + Math.round(value * 86_400_000)).toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    const german = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (german) {
      const [, d, m, y] = german;
      const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
      if (date.getUTCDate() === Number(d) && date.getUTCMonth() === Number(m) - 1) {
        return date.toISOString().slice(0, 10);
      }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return value.trim();
  }
  return null;
}
