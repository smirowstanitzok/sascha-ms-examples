// src/convert.ts
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import { CSV_HEADER, loanToCsvRow, type Loan } from './csv.js';

// Reads NDJSON line by line and writes CSV. Only one line is held in memory at a time.
export async function convertLoans(input: Readable, output: Writable): Promise<number> {
  const writeLine = async (line: string): Promise<void> => {
    // Backpressure: if the buffer is full, wait until it has drained
    if (!output.write(line + '\n')) {
      await once(output, 'drain');
    }
  };

  await writeLine(CSV_HEADER);
  let rows = 0;
  const lines = createInterface({ input, crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    await writeLine(loanToCsvRow(JSON.parse(line) as Loan));
    rows++;
  }
  output.end();
  return rows;
}
