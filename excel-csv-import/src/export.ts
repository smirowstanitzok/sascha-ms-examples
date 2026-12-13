// src/export.ts
const FORMULA_START = /^[=+\-@\t\r\uff1d\uff0b\uff0d\uff20]/;
const NEEDS_QUOTES = /[;"\r\n]/;

/** Text that Excel would read as a formula gets a leading apostrophe. */
export function protectText(value: string): string {
  return FORMULA_START.test(value) ? `'${value}` : value;
}

function formatCell(value: string | number): string {
  const text =
    typeof value === 'number'
      ? value.toLocaleString('de-DE', { useGrouping: false, maximumFractionDigits: 10 })
      : protectText(value);
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** CSV that a German Excel opens correctly by double-click: UTF-8 with BOM, semicolon, CRLF. */
export function toExcelCsv(header: string[], rows: (string | number)[][]): Buffer {
  const lines = [header, ...rows].map((row) => row.map(formatCell).join(';'));
  return Buffer.from('\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
}
