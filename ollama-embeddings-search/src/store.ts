// src/store.ts
import { readFile, writeFile } from 'node:fs/promises';
import type { Chunk } from './chunk.js';

export interface IndexedChunk extends Chunk {
  vector: number[];
}

export interface NoteIndex {
  model: string;
  dims: number;
  createdAt: string;
  chunks: IndexedChunk[];
}

export async function loadIndex(path: string): Promise<NoteIndex | undefined> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as NoteIndex;
  } catch {
    return undefined; // no index yet
  }
}

export async function saveIndex(path: string, index: NoteIndex): Promise<void> {
  // round vectors to 5 decimals: halves the file, hardly any loss in quality
  const slim = {
    ...index,
    chunks: index.chunks.map((c) => ({ ...c, vector: c.vector.map((x) => Math.round(x * 1e5) / 1e5) })),
  };
  await writeFile(path, JSON.stringify(slim));
}

// Reuses vectors from the old index if model, length and content are unchanged
export function reuseVectors(chunks: Chunk[], old: NoteIndex | undefined, model: string, dims: number) {
  const known = new Map<string, number[]>();
  if (old && old.model === model && old.dims === dims) {
    for (const c of old.chunks) known.set(c.hash, c.vector);
  }
  const done: IndexedChunk[] = [];
  const todo: Chunk[] = [];
  for (const c of chunks) {
    const v = known.get(c.hash);
    if (v) done.push({ ...c, vector: v });
    else todo.push(c);
  }
  return { done, todo };
}
