// src/query-rewrite.ts
import type { Hit, Retriever } from "./types.js";

/**
 * Appends known synonyms to the question before searching.
 * The list comes from the misses of the evaluation, not from gut feeling.
 */
export class SynonymRetriever implements Retriever {
  constructor(
    private readonly inner: Retriever,
    private readonly synonyms: Record<string, string[]>,
  ) {}

  async search(query: string, k: number): Promise<Hit[]> {
    const extra = Object.entries(this.synonyms)
      .filter(([word]) => query.toLowerCase().includes(word))
      .flatMap(([, alternatives]) => alternatives);
    return this.inner.search([query, ...extra].join(" "), k);
  }
}

export const bikeRentalSynonyms: Record<string, string[]> = {
  student: ["learners", "university"],
  break: ["damage", "liability", "deductible"],
};
