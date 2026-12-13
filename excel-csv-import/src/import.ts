// src/import.ts
import { Readable } from 'node:stream';
import { parse } from 'csv-parse';
import { ExcelTextDecoder, type CsvEncoding } from './encoding.ts';
import { detectDelimiter, readSepHint, type Delimiter } from './delimiter.ts';
import { parseGermanDate, parseGermanNumber, restoreLeadingZeros } from './values.ts';

export interface PriceListItem {
  articleNo: string;
  name: string;
  priceCents: number;
  validFrom: string;
  minQuantity: number;
}

export type RowResult =
  | { ok: true; line: number; item: PriceListItem }
  | { ok: false; line: number; errors: string[] };

export interface ImportReport {
  encoding: CsvEncoding | undefined;
  delimiter: Delimiter;
  items: PriceListItem[];
  rejected: Extract<RowResult, { ok: false }>[];
}

/** "Preis (€)" → "preis", "Gültig ab" → "gültig ab" */
export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s*\(.*\)$/, '').replace(/\s+/g, ' ');
}

const REQUIRED = ['artikelnummer', 'bezeichnung', 'preis', 'gültig ab', 'mindestmenge'];

export function mapRow(record: Record<string, string>, line: number): RowResult {
  const errors: string[] = [];
  const missing = REQUIRED.filter((key) => !record[key]?.trim());
  if (missing.length > 0) return { ok: false, line, errors: [`Empty fields: ${missing.join(', ')}`] };

  const articleNo = restoreLeadingZeros(record['artikelnummer']!, 5);
  if (!/^\d{5}$/.test(articleNo)) errors.push(`Article number "${record['artikelnummer']}" does not have five digits`);

  const price = parseGermanNumber(record['preis']!);
  if (price === undefined || price < 0) errors.push(`Price "${record['preis']}" is not a German number`);

  const validFrom = parseGermanDate(record['gültig ab']!);
  if (!validFrom) errors.push(`Date "${record['gültig ab']}" is not a valid DD.MM.YYYY`);

  const minQuantity = parseGermanNumber(record['mindestmenge']!);
  if (minQuantity === undefined || !Number.isInteger(minQuantity) || minQuantity < 1) {
    errors.push(`Minimum quantity "${record['mindestmenge']}" is not an integer ≥ 1`);
  }

  if (errors.length > 0) return { ok: false, line, errors };
  return {
    ok: true,
    line,
    item: {
      articleNo,
      name: record['bezeichnung']!.trim(),
      // Store money in cents so that 0.1 + 0.2 does not become a rounding problem
      priceCents: Math.round(price! * 100),
      validFrom: validFrom!,
      minQuantity: minQuantity!,
    },
  };
}

/** Reads an Excel CSV as a stream: encoding and delimiter are detected. */
export async function* readPriceList(
  input: Readable,
  info: { encoding?: CsvEncoding; delimiter?: Delimiter } = {},
): AsyncGenerator<RowResult> {
  const decoder = new ExcelTextDecoder();
  const text = input.pipe(decoder);
  input.on('error', (err) => decoder.destroy(err));
  const chunks = text[Symbol.asyncIterator]() as AsyncIterator<string>;

  // Wait for the first line to determine the delimiter
  let head = '';
  while (!head.includes('\n')) {
    const next = await chunks.next();
    if (next.done) break;
    head += next.value;
  }
  info.encoding = decoder.detectedEncoding;

  let firstLine = head.split(/\r?\n/, 1)[0] ?? '';
  const sepHint = readSepHint(firstLine);
  if (sepHint) {
    head = head.slice(head.indexOf('\n') + 1);
    firstLine = head.split(/\r?\n/, 1)[0] ?? '';
  }
  const delimiter = sepHint ?? detectDelimiter(firstLine);
  info.delimiter = delimiter;

  const source = Readable.from(
    (async function* () {
      yield head;
      for (;;) {
        const next = await chunks.next();
        if (next.done) return;
        yield next.value;
      }
    })(),
  );
  const parser = source.pipe(
    parse({
      delimiter,
      bom: true,
      columns: (headers: string[]) => headers.map(normalizeHeader),
      skip_empty_lines: true,
      relax_column_count: true,
      info: true,
    }),
  );
  source.on('error', (err) => parser.destroy(err));

  for await (const { record, info: rowInfo } of parser as AsyncIterable<{
    record: Record<string, string>;
    info: { lines: number };
  }>) {
    // With a sep= line, every row sits one line further down in the file
    yield mapRow(record, rowInfo.lines + (sepHint ? 1 : 0));
  }
}

/** Convenience variant: read everything and return a report. */
export async function importPriceList(input: Readable): Promise<ImportReport> {
  const info: { encoding?: CsvEncoding; delimiter?: Delimiter } = {};
  const items: PriceListItem[] = [];
  const rejected: ImportReport['rejected'] = [];
  for await (const row of readPriceList(input, info)) {
    if (row.ok) items.push(row.item);
    else rejected.push(row);
  }
  return { encoding: info.encoding, delimiter: info.delimiter ?? ';', items, rejected };
}
