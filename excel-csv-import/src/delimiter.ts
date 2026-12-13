// src/delimiter.ts
const CANDIDATES = [';', ',', '\t'] as const;
export type Delimiter = (typeof CANDIDATES)[number];

/** Counts possible delimiters in the header line, ignoring text inside quotes. */
export function detectDelimiter(headerLine: string): Delimiter {
  const counts = new Map<string, number>(CANDIDATES.map((c) => [c, 0]));
  let inQuotes = false;
  for (const ch of headerLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && counts.has(ch)) counts.set(ch, counts.get(ch)! + 1);
  }
  let best: Delimiter = ';';
  let max = 0;
  for (const c of CANDIDATES) {
    const n = counts.get(c)!;
    if (n > max) {
      best = c;
      max = n;
    }
  }
  return best;
}

/** Some exports start with a line like "sep=;". */
export function readSepHint(firstLine: string): Delimiter | undefined {
  const match = /^"?sep=(.)"?\s*$/i.exec(firstLine);
  const ch = match?.[1];
  return ch && (CANDIDATES as readonly string[]).includes(ch) ? (ch as Delimiter) : undefined;
}
