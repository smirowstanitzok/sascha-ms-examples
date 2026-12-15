// src/report.ts
import { writeFile } from 'node:fs/promises';
import { stringify } from 'csv-stringify/sync';
import type { ReportLine } from './validate.ts';

// An error report that Excel opens correctly on double-click:
// UTF-8 with BOM, semicolon as delimiter, Windows line endings.
export function toExcelCsv(errors: ReportLine[]): string {
  return stringify(
    errors.map((e) => [e.line, e.column, e.value, e.message]),
    {
      bom: true,
      delimiter: ';',
      record_delimiter: 'windows',
      header: true,
      columns: ['Line', 'Column', 'Value in file', 'What to do'],
    },
  );
}

export async function writeErrorReport(path: string, errors: ReportLine[]): Promise<void> {
  await writeFile(path, toExcelCsv(errors), 'utf8');
}
