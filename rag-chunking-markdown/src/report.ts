// src/report.ts
// Metrics to check a chunking configuration before you create embeddings.
import type { Chunk } from "./chunker.ts";

export interface ChunkReport {
  count: number;
  minTokens: number;
  medianTokens: number;
  p95Tokens: number;
  maxTokens: number;
  overLimit: number; // chunks above the limit (should be 0)
  tiny: number; // chunks below the minimum size
  withoutHeading: number; // chunks without heading context
  duplicates: number; // identical text in several chunks
}

const percentile = (sorted: number[], p: number) =>
  sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]! : 0;

export function buildReport(chunks: Chunk[], limit: number, minimum: number): ChunkReport {
  const sizes = chunks.map((c) => c.tokens).sort((a, b) => a - b);
  const seen = new Set<string>();
  let duplicates = 0;
  for (const c of chunks) {
    if (seen.has(c.body)) duplicates++;
    seen.add(c.body);
  }
  return {
    count: chunks.length,
    minTokens: sizes[0] ?? 0,
    medianTokens: percentile(sizes, 50),
    p95Tokens: percentile(sizes, 95),
    maxTokens: sizes[sizes.length - 1] ?? 0,
    overLimit: sizes.filter((s) => s > limit).length,
    tiny: sizes.filter((s) => s < minimum).length,
    withoutHeading: chunks.filter((c) => c.headingPath.length === 0).length,
    duplicates,
  };
}
