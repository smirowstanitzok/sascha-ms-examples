// src/import-csv.ts
import type { Readable } from 'node:stream';
import { parse } from 'csv-parse';
import type { BatchWriter, MediaItem } from './batch-writer.ts';

export type ImportResult = {
  read: number;
  written: number;
  invalid: number;
  errors: string[];
};

type Options = {
  batchSize?: number;
  maxErrorsInReport?: number;
  signal?: AbortSignal;
};

// Validates one CSV row and turns it into a MediaItem.
// Returns an error message if the row is unusable.
export function toMediaItem(row: Record<string, string>): MediaItem | string {
  const isbn = (row.isbn ?? '').replace(/-/g, '').trim();
  if (!/^\d{13}$/.test(isbn)) return `invalid ISBN "${row.isbn ?? ''}"`;

  const title = (row.title ?? '').trim();
  if (title === '') return 'title missing';

  const year = Number(row.year);
  if (!Number.isInteger(year) || year < 1450 || year > 2100) return `invalid year "${row.year ?? ''}"`;

  const copies = Number(row.copies);
  if (!Number.isInteger(copies) || copies < 0) return `invalid copies "${row.copies ?? ''}"`;

  return { isbn, title, author: (row.author ?? '').trim(), year, copies };
}

// Reads a CSV file as a stream, validates every row and writes
// valid items in batches. Memory usage stays roughly the same
// regardless of the file size.
export async function importCsv(
  source: Readable,
  writer: BatchWriter,
  options: Options = {},
): Promise<ImportResult> {
  const batchSize = options.batchSize ?? 25;
  const maxErrors = options.maxErrorsInReport ?? 50;
  const result: ImportResult = { read: 0, written: 0, invalid: 0, errors: [] };

  const parser = source.pipe(
    parse({
      bom: true,
      columns: (header: string[]) => header.map((column) => column.trim().toLowerCase()),
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }),
  );
  // Forward errors from the source stream (e.g. a dropped S3 connection) to the parser.
  source.once('error', (err) => parser.destroy(err));
  options.signal?.addEventListener('abort', () => parser.destroy(options.signal?.reason), { once: true });

  let batch: MediaItem[] = [];
  const flush = async () => {
    if (batch.length === 0) return;
    await writer.write(batch);
    result.written += batch.length;
    batch = [];
  };

  for await (const row of parser as AsyncIterable<Record<string, string>>) {
    result.read++;
    const item = toMediaItem(row);
    if (typeof item === 'string') {
      result.invalid++;
      if (result.errors.length < maxErrors) {
        // +1 for the header row, so the number matches the line in your editor.
        result.errors.push(`Line ${result.read + 1}: ${item}`);
      }
      continue;
    }
    batch.push(item);
    if (batch.length === batchSize) await flush();
  }
  await flush();
  return result;
}
