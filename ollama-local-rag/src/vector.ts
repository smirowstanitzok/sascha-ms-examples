// src/vector.ts

// Cosine similarity: 1 = same direction, 0 = nothing in common
export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error(`Dimensions do not match: ${a.length} vs. ${b.length}`);
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Matryoshka: shorten the vector and scale it back to length 1
export function shorten(v: number[], dims: number): number[] {
  if (dims >= v.length) return v;
  const cut = v.slice(0, dims);
  const norm = Math.sqrt(cut.reduce((s, x) => s + x * x, 0));
  return norm === 0 ? cut : cut.map((x) => x / norm);
}

export interface Scored<T> {
  item: T;
  score: number;
}

// The k most similar entries above a minimum similarity
export function topK<T>(query: number[], items: { vector: number[]; item: T }[], k = 5, minScore = 0.3): Scored<T>[] {
  return items
    .map(({ vector, item }) => ({ item, score: cosine(query, vector) }))
    .filter((s) => s.score >= minScore)
    .sort((x, y) => y.score - x.score)
    .slice(0, k);
}
