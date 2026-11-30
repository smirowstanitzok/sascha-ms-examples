# Evaluate RAG retrieval: recall@k and MRR in TypeScript

Example code for the article:

- English: [Evaluate RAG retrieval: recall@k and MRR in TypeScript](https://sascha-ms.de/en/evaluate-rag-retrieval-recall-mrr)
- German: [RAG Retrieval evaluieren: Recall@k und MRR in TypeScript](https://sascha-ms.de/2026/4402-rag-retrieval-evaluieren)

A small, fully offline measurement setup for the retrieval half of a RAG system: a golden set with expected passages ("evidence"), a BM25 stand-in retriever, recall@k, MRR and average context size, a CLI gate for CI and a nightly Lambda (AWS CDK) that publishes the numbers as CloudWatch metrics via Embedded Metric Format.

## Files

| File | Purpose |
| --- | --- |
| `src/types.ts` | `Retriever` interface and data types |
| `src/corpus.ts` | Fictional help pages of a bike rental |
| `src/golden-set.ts` | Development questions and a separate test set |
| `src/chunker.ts` | Simple heading-aware chunker |
| `src/retriever.ts` | BM25 retriever (offline, deterministic) |
| `src/query-rewrite.ts` | Synonym-based query rewriting |
| `src/metrics.ts` | recall@k, reciprocal rank, context size |
| `src/evaluate.ts` | Runs a golden set against a retriever |
| `src/cli.ts` | Compares configurations, exits with 1 below the threshold |
| `src/handler.ts` | Lambda handler that logs EMF metrics |
| `lib/rag-eval-stack.ts`, `bin/app.ts`, `cdk.json` | CDK stack: function, nightly rule, alarm |
| `test/*.test.ts` | Tests with the Node.js test runner |

## Run

```bash
npm install
npm test
npm run typecheck
npm run eval            # fails on purpose: the test set shows the synonym list overfits
MIN_RECALL=0.7 npm run eval
npx cdk synth           # optional, needs no AWS credentials
```

Swap `Bm25Retriever` for your real search (Bedrock Knowledge Bases, S3 Vectors, OpenSearch …) by implementing the `Retriever` interface.

## Tested with

Node.js 22, TypeScript 5.9, tsx 4.23, aws-cdk-lib 2.278, esbuild 0.28.
