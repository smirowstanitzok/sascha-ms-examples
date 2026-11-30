// src/types.ts
export interface SourceDoc {
  id: string;
  title: string;
  markdown: string;
}

export interface Chunk {
  id: string;
  docId: string;
  text: string;
}

export interface Hit {
  chunk: Chunk;
  score: number;
}

/** Every search we want to measure implements this interface: BM25, vector search or Bedrock. */
export interface Retriever {
  search(query: string, k: number): Promise<Hit[]>;
}

/** A golden set question with the passages that must show up in the hits. */
export interface GoldenQuestion {
  id: string;
  question: string;
  evidence: string[];
}
