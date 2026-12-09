// src/embed.ts
import { Ollama } from 'ollama';
import { shorten } from './vector.js';

export interface EmbedConfig {
  host: string;
  model: string;
  dims: number;      // 768 = full length for EmbeddingGemma, 256 saves space
  batchSize: number; // number of texts per request
}

export const defaultConfig: EmbedConfig = {
  host: process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434',
  model: process.env.EMBED_MODEL ?? 'embeddinggemma',
  dims: Number(process.env.EMBED_DIMS ?? 256),
  batchSize: 16,
};

// Prefixes from the EmbeddingGemma model card: mark queries and documents differently
export const asQuery = (q: string) => `task: search result | query: ${q}`;
export const asDocument = (title: string, text: string) => `title: ${title || 'none'} | text: ${text}`;

export async function embedAll(texts: string[], cfg: EmbedConfig = defaultConfig): Promise<number[][]> {
  const client = new Ollama({ host: cfg.host });
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += cfg.batchSize) {
    const batch = texts.slice(i, i + cfg.batchSize);
    const res = await client.embed({
      model: cfg.model,
      input: batch,
      truncate: false,  // better an error than silently truncated text
      keep_alive: '10m',
    });
    if (res.embeddings.length !== batch.length) {
      throw new Error(`Expected ${batch.length} vectors, got ${res.embeddings.length}`);
    }
    vectors.push(...res.embeddings.map((v) => shorten(v, cfg.dims)));
  }
  return vectors;
}
