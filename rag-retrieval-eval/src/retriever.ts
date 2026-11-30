// src/retriever.ts
import type { Chunk, Hit, Retriever } from "./types.js";

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "i", "you", "it", "is", "in", "on", "with", "how", "what", "where",
  "when", "for", "to", "my", "can", "do", "does", "if", "too", "as", "of", "at", "be", "have", "get", "now", "well",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/-/g, "") // "e-bike" becomes "ebike"
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map((t) => (t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t)) // crude stem: "costs" -> "cost"
    .map((t) => (t.length > 6 ? t.slice(0, 6) : t)); // "rentals" and "rental" match, "bike" and "bicycle" do not
}

/** BM25 as a local stand-in for a real search. Runs offline and is deterministic. */
export class Bm25Retriever implements Retriever {
  private readonly docs: { chunk: Chunk; tf: Map<string, number>; length: number }[];
  private readonly df = new Map<string, number>();
  private readonly avgLength: number;

  constructor(chunks: Chunk[], private readonly k1 = 1.2, private readonly b = 0.75) {
    this.docs = chunks.map((chunk) => {
      const tokens = tokenize(chunk.text);
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return { chunk, tf, length: tokens.length };
    });
    this.avgLength = this.docs.reduce((sum, d) => sum + d.length, 0) / Math.max(this.docs.length, 1);
  }

  async search(query: string, k: number): Promise<Hit[]> {
    const terms = tokenize(query);
    const n = this.docs.length;
    const hits = this.docs.map(({ chunk, tf, length }) => {
      let score = 0;
      for (const term of terms) {
        const f = tf.get(term) ?? 0;
        if (f === 0) continue;
        const df = this.df.get(term) ?? 0;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        score += idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * length) / this.avgLength)));
      }
      return { chunk, score };
    });
    return hits
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id))
      .slice(0, k);
  }
}
