// src/handler.ts
import { chunkCorpus } from "./chunker.js";
import { corpus } from "./corpus.js";
import { evaluate } from "./evaluate.js";
import { goldenSet, holdoutSet } from "./golden-set.js";
import { bikeRentalSynonyms, SynonymRetriever } from "./query-rewrite.js";
import { Bm25Retriever } from "./retriever.js";

const K = Number(process.env.EVAL_K ?? 3);
const CHUNK_SIZE = Number(process.env.CHUNK_SIZE ?? 300);

// Runs nightly on a schedule. In real life you replace the Bm25Retriever with your production search.
export const handler = async () => {
  const retriever = new SynonymRetriever(new Bm25Retriever(chunkCorpus(corpus, CHUNK_SIZE)), bikeRentalSynonyms);
  // In production the whole golden set counts: dev and test questions together.
  const report = await evaluate(`chunk-${CHUNK_SIZE}`, retriever, [...goldenSet, ...holdoutSet], K);

  // Embedded Metric Format: CloudWatch turns this log line into metrics, no PutMetricData needed.
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: Date.now(),
        CloudWatchMetrics: [
          {
            Namespace: "RagEval",
            Dimensions: [["Retriever"]],
            Metrics: [
              { Name: "RecallAtK", Unit: "None" },
              { Name: "MRR", Unit: "None" },
            ],
          },
        ],
      },
      Retriever: "bike-rental-help",
      RecallAtK: report.recallAtK,
      MRR: report.mrr,
      misses: report.misses,
    }),
  );
  return { recallAtK: report.recallAtK, mrr: report.mrr, misses: report.misses };
};
