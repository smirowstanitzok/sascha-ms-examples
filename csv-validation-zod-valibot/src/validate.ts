// src/validate.ts
import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';
import { labelFor, mapHeader, missingColumns } from './columns.ts';
import type { Bike, RowValidator } from './types.ts';

export interface ReportLine {
  line: number; // line number as in Excel (header = 1)
  column: string; // column header as in the file
  value: string; // the original value from the cell
  message: string;
}

export interface ValidationSummary {
  valid: Bike[];
  errors: ReportLine[];
  rowsRead: number;
  rowsWithErrors: number;
  truncated: boolean;
}

export interface ValidateOptions {
  validator: RowValidator;
  maxErrors?: number; // protects against huge reports for a completely wrong file
}

export async function validateCsv(
  source: NodeJS.ReadableStream,
  { validator, maxErrors = 1000 }: ValidateOptions,
): Promise<ValidationSummary> {
  const summary: ValidationSummary = { valid: [], errors: [], rowsRead: 0, rowsWithErrors: 0, truncated: false };

  const parser = source.pipe(
    parse({
      bom: true,
      delimiter: ';',
      skip_empty_lines: true,
      info: true,
      columns: (headers: string[]) => {
        const missing = missingColumns(headers);
        if (missing.length > 0) {
          throw new Error(`Columns missing in the file: ${missing.join(', ')}`);
        }
        return headers.map(mapHeader);
      },
    }),
  );

  for await (const { record, info } of parser as AsyncIterable<{ record: Record<string, string>; info: { lines: number } }>) {
    summary.rowsRead += 1;
    const result = validator(record);
    if (result.ok) {
      summary.valid.push(result.value);
      continue;
    }
    summary.rowsWithErrors += 1;
    for (const issue of result.issues) {
      if (summary.errors.length >= maxErrors) {
        summary.truncated = true;
        break;
      }
      summary.errors.push({
        line: info.lines,
        column: labelFor(issue.field),
        value: record[issue.field] ?? '',
        message: issue.message,
      });
    }
  }
  return summary;
}

export function validateFile(path: string, options: ValidateOptions): Promise<ValidationSummary> {
  return validateCsv(createReadStream(path), options);
}
