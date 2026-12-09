// src/score.ts
import type { RagResult } from './answer.js';

export interface Case {
  question: string;
  expectFile: string | null; // null = the notes do not contain the answer
}

export interface Score {
  retrievalHit: boolean; // expected file was in the context
  citedRight: boolean;   // answer cites the expected file
  abstainedRight: boolean; // "I don't know" exactly when the notes have nothing
}

export function score(c: Case, r: RagResult): Score {
  if (c.expectFile === null) {
    return { retrievalHit: true, citedRight: true, abstainedRight: !r.answered };
  }
  return {
    retrievalHit: r.candidates.some((s) => s.file === c.expectFile),
    citedRight: r.answered && r.sources.some((s) => s.file === c.expectFile),
    abstainedRight: r.answered,
  };
}
