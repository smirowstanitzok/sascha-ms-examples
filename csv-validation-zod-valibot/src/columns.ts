// src/columns.ts
// The column headers as the business team writes them in Excel,
// and the internal field names the code works with.
export const COLUMNS = {
  'Frame number': 'frameNo',
  'Model': 'model',
  'Type': 'type',
  'Purchase price': 'price',
  'Purchase date': 'purchasedOn',
  'Station': 'station',
  'Battery (Wh)': 'batteryWh',
  'Service email': 'serviceEmail',
} as const;

export type Header = keyof typeof COLUMNS;
export type FieldKey = (typeof COLUMNS)[Header];
export type RawRow = Record<FieldKey, string>;

const LABELS = Object.fromEntries(
  Object.entries(COLUMNS).map(([header, key]) => [key, header]),
) as Record<FieldKey, Header>;

// For the error report: "purchasedOn" becomes "Purchase date" again.
export function labelFor(key: string): string {
  return LABELS[key as FieldKey] ?? key;
}

export function mapHeader(header: string): string {
  return COLUMNS[header.trim() as Header] ?? header.trim();
}

export function missingColumns(headers: string[]): Header[] {
  const present = new Set(headers.map((h) => h.trim()));
  return (Object.keys(COLUMNS) as Header[]).filter((h) => !present.has(h));
}
