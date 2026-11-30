// src/metrics.ts
import type { Hit } from "./types.js";

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** A hit is relevant if it contains at least one of the expected passages. */
export function matchesEvidence(hit: Hit, evidence: string): boolean {
  return normalize(hit.chunk.text).includes(normalize(evidence));
}

/** Share of expected passages that appear in the first k hits (0 to 1). */
export function recallAtK(hits: Hit[], evidence: string[], k: number): number {
  if (evidence.length === 0) throw new Error("Golden set question without evidence");
  const top = hits.slice(0, k);
  const found = evidence.filter((e) => top.some((h) => matchesEvidence(h, e)));
  return found.length / evidence.length;
}

/** 1 / rank of the first relevant hit, 0 if there is none. */
export function reciprocalRank(hits: Hit[], evidence: string[]): number {
  const index = hits.findIndex((h) => evidence.some((e) => matchesEvidence(h, e)));
  return index === -1 ? 0 : 1 / (index + 1);
}

/** How much text does the model have to read? Sum of characters in the first k hits. */
export function contextChars(hits: Hit[], k: number): number {
  return hits.slice(0, k).reduce((sum, h) => sum + h.chunk.text.length, 0);
}

export const mean = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
