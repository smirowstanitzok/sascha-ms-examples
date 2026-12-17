// src/confidence.ts
import type { Label } from "./labels.js";

export interface Vote {
  label: Label;
  votes: number;
  total: number;
  share: number; // share of samples that voted for this label
}

// Majority vote across all samples.
// Invalid answers (null) are counted and therefore lower the agreement.
export function majorityVote(samples: (Label | null)[]): Vote | null {
  const counts = new Map<Label, number>();
  for (const sample of samples) {
    if (sample) counts.set(sample, (counts.get(sample) ?? 0) + 1);
  }
  let best: Label | null = null;
  let bestCount = 0;
  for (const [label, count] of counts) {
    if (count > bestCount) {
      best = label;
      bestCount = count;
    }
  }
  if (!best) return null;
  return { label: best, votes: bestCount, total: samples.length, share: bestCount / samples.length };
}

export type Decision =
  | { kind: "auto"; label: Label; confidence: number }
  | { kind: "unsure"; bestGuess: Label | null; confidence: number };

// Decides: sort automatically or hand over to a human.
export function decide(samples: (Label | null)[], threshold: number): Decision {
  const vote = majorityVote(samples);
  const confidence = vote?.share ?? 0;
  if (vote && confidence >= threshold) {
    return { kind: "auto", label: vote.label, confidence };
  }
  return { kind: "unsure", bestGuess: vote?.label ?? null, confidence };
}
