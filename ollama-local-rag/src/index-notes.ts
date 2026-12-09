// src/index-notes.ts
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { chunkMarkdown, type Chunk } from './chunk.js';
import { asDocument, defaultConfig, embedAll } from './embed.js';
import { loadIndex, reuseVectors, saveIndex } from './store.js';

const notesDir = process.argv[2] ?? 'notes';
const indexFile = process.env.INDEX_FILE ?? 'notes-index.json';

async function* markdownFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory() && !entry.name.startsWith('.')) yield* markdownFiles(path);
    else if (entry.isFile() && entry.name.endsWith('.md')) yield path;
  }
}

const started = Date.now();
const chunks: Chunk[] = [];
for await (const path of markdownFiles(notesDir)) {
  chunks.push(...chunkMarkdown(relative(notesDir, path), await readFile(path, 'utf8')));
}

const { model, dims } = defaultConfig;
const { done, todo } = reuseVectors(chunks, await loadIndex(indexFile), model, dims);
const vectors = await embedAll(todo.map((c) => asDocument(c.title, `${c.heading}\n${c.text}`)));
const fresh = todo.map((c, i) => ({ ...c, vector: vectors[i] }));

await saveIndex(indexFile, { model, dims, createdAt: new Date().toISOString(), chunks: [...done, ...fresh] });
console.log(
  `${chunks.length} sections, ${todo.length} newly embedded, ` +
  `${((Date.now() - started) / 1000).toFixed(1)} s -> ${indexFile}`,
);
