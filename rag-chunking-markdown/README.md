# RAG chunking for Markdown with TypeScript and AWS Lambda

Structure-aware Markdown chunker for RAG: cuts at headings, paragraphs and sentences, prepends the heading path to every chunk, keeps code blocks and tables together (repeating the table header when a table must be split) and creates stable content-hash IDs. A small report checks chunk sizes before you pay for embeddings. A Lambda function (Serverless Framework v4) chunks Markdown files uploaded to `docs/` and writes JSON Lines to `chunks/`.

- Article (English): https://sascha-ms.de/en/rag-chunking-typescript
- Article (German): https://sascha-ms.de/2026/4348-rag-chunking-typescript

## Files

| File | Purpose |
| --- | --- |
| `src/chunker.ts` | Markdown parser and chunker |
| `src/report.ts` | Size metrics for a chunk set |
| `src/handler.ts` | S3-triggered Lambda handler |
| `scripts/report.ts` | Local report: `npm run report -- docs/returns.md 120` |
| `test/chunker.test.ts` | Tests with the Node.js test runner |
| `docs/returns.md` | Sample help center document (fictional bike rental) |
| `serverless.yml` | Bucket, function and least-privilege IAM |

## Run

```bash
npm install
npm run typecheck
npm test
npm run report -- docs/returns.md 120
# deploy (needs AWS credentials and Serverless Framework v4)
serverless deploy --stage dev
```

Tested with Node.js 22, TypeScript 7.0.2, tsx 4.23.15 and @aws-sdk/client-s3 3.1179.0 (10 tests green). Lambda runtime: nodejs24.x.
