// src/values.ts
// Turn German/European notation into values the code understands.

// Accepts "1249", "1249,5", "1249,00" and "1.249,00" – but not "1,249.00".
export const GERMAN_AMOUNT = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/;

export function germanAmountToCents(text: string): number {
  const [euros, cents = ''] = text.replace(/\./g, '').split(',');
  return Number(euros) * 100 + Number(cents.padEnd(2, '0'));
}

export const GERMAN_DATE = /^(\d{2})\.(\d{2})\.(\d{4})$/;

// Returns "2026-03-31", or null if the day does not exist (e.g. 31.02.2026).
export function germanDateToIso(text: string): string | null {
  const match = GERMAN_DATE.exec(text);
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const valid =
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day);
  return valid ? date.toISOString().slice(0, 10) : null;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
