// src/evaluate.ts
import { contextChars, mean, recallAtK, reciprocalRank } from "./metrics.js";
import type { GoldenQuestion, Retriever } from "./types.js";

export interface QuestionResult {
  id: string;
  recall: number;
  rr: number;
  chars: number;
}

export interface EvalReport {
  label: string;
  k: number;
  recallAtK: number;
  mrr: number;
  avgContextChars: number;
  misses: string[];
  results: QuestionResult[];
}

export async function evaluate(
  label: string,
  retriever: Retriever,
  golden: GoldenQuestion[],
  k: number,
): Promise<EvalReport> {
  const results: QuestionResult[] = [];
  for (const q of golden) {
    // For MRR we look deeper than k, otherwise a hit at rank k+1 would be invisible.
    const hits = await retriever.search(q.question, Math.max(k, 20));
    results.push({
      id: q.id,
      recall: recallAtK(hits, q.evidence, k),
      rr: reciprocalRank(hits, q.evidence),
      chars: contextChars(hits, k),
    });
  }
  return {
    label,
    k,
    recallAtK: mean(results.map((r) => r.recall)),
    mrr: mean(results.map((r) => r.rr)),
    avgContextChars: Math.round(mean(results.map((r) => r.chars))),
    misses: results.filter((r) => r.recall < 1).map((r) => r.id),
    results,
  };
}
