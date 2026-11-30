// src/cli.ts
import { chunkCorpus } from "./chunker.js";
import { corpus } from "./corpus.js";
import { evaluate, type EvalReport } from "./evaluate.js";
import { goldenSet, holdoutSet } from "./golden-set.js";
import { bikeRentalSynonyms, SynonymRetriever } from "./query-rewrite.js";
import { Bm25Retriever } from "./retriever.js";
import type { Retriever } from "./types.js";

const K = Number(process.env.EVAL_K ?? 3);
const MIN_RECALL = Number(process.env.MIN_RECALL ?? 0.85);

const bm25 = (size: number) => new Bm25Retriever(chunkCorpus(corpus, size));

// The first configuration is the candidate that should go to production.
const configs: { label: string; retriever: Retriever }[] = [
  { label: "300 chars + synonyms", retriever: new SynonymRetriever(bm25(300), bikeRentalSynonyms) },
  { label: "300 chars", retriever: bm25(300) },
  { label: "1200 chars", retriever: bm25(1200) },
];

const reports: { dev: EvalReport; test: EvalReport }[] = [];
for (const { label, retriever } of configs) {
  reports.push({
    dev: await evaluate(label, retriever, goldenSet, K),
    test: await evaluate(label, retriever, holdoutSet, K),
  });
}

console.table(
  reports.map(({ dev, test }) => ({
    Configuration: dev.label,
    [`Recall@${K}`]: dev.recallAtK.toFixed(2),
    MRR: dev.mrr.toFixed(2),
    "Avg context": dev.avgContextChars,
    Misses: dev.misses.join(", ") || "–",
    [`Test set recall@${K}`]: test.recallAtK.toFixed(2),
  })),
);

// The gate checks the test set: nothing was tuned on it.
const candidate = reports[0]!.test;
if (candidate.recallAtK < MIN_RECALL) {
  console.error(`Recall@${K} ${candidate.recallAtK.toFixed(2)} is below ${MIN_RECALL}. Failing the build.`);
  process.exit(1);
}
console.log(`Recall@${K} ${candidate.recallAtK.toFixed(2)} >= ${MIN_RECALL}. All good.`);
