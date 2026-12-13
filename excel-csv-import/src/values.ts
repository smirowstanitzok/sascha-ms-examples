// src/values.ts

// Spaces, non-breaking spaces (including narrow ones), euro and percent signs
const NOISE = /[\s\u00a0\u202f€%]/g;
const GERMAN_NUMBER = /^[-+]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/;

/** "1.234,56 €" → 1234.56; anything that is not clearly German → undefined */
export function parseGermanNumber(raw: string): number | undefined {
  const s = raw.replace(NOISE, '');
  if (!GERMAN_NUMBER.test(s)) return undefined;
  return Number(s.replaceAll('.', '').replace(',', '.'));
}

const DAY_MS = 86_400_000;

/**
 * Excel serial number (1900 date system) → ISO date.
 * Valid from 1900-03-01, because Excel counts the non-existent 1900-02-29.
 */
export function excelSerialToIsoDate(serial: number): string {
  return new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * DAY_MS).toISOString().slice(0, 10);
}

/** "13.12.2026" or an Excel serial number like "46369" → "2026-12-13" */
export function parseGermanDate(raw: string): string | undefined {
  const s = raw.trim();
  if (/^\d{5}$/.test(s)) return excelSerialToIsoDate(Number(s));

  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  if (!m) return undefined;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Catches dates like 31.02. that Date would silently shift
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return undefined;
  }
  return date.toISOString().slice(0, 10);
}

/** Excel turns "00412" into 412 when opening – this brings the zeros back. */
export function restoreLeadingZeros(raw: string, length: number): string {
  const s = raw.trim();
  return /^\d+$/.test(s) ? s.padStart(length, '0') : s;
}
