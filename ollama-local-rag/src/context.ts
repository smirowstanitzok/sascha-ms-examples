// src/context.ts
import type { IndexedChunk } from './store.js';
import type { Scored } from './vector.js';

export interface SourceRef {
  n: number; // number the model cites: [1], [2], ...
  file: string;
  heading: string;
  score: number;
}

const MAX_CONTEXT_CHARS = 6000; // roughly 1,500 to 2,000 tokens, leaves room for question and answer

// Builds a numbered block of sources from the hits
export function buildContext(hits: Scored<IndexedChunk>[], maxChars = MAX_CONTEXT_CHARS) {
  const sources: SourceRef[] = [];
  const blocks: string[] = [];
  let used = 0;
  for (const { item, score } of hits) {
    const n = sources.length + 1;
    const block = `<source n="${n}" file="${item.file}" section="${item.heading}">\n${item.text}\n</source>`;
    if (used + block.length > maxChars && blocks.length > 0) break; // the best hit always goes in
    blocks.push(block);
    sources.push({ n, file: item.file, heading: item.heading, score });
    used += block.length;
  }
  return { text: blocks.join('\n\n'), sources };
}
