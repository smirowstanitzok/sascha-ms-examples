# RAG with Ollama: local answers with citations in TypeScript

Example code for the article **“RAG with Ollama: local answers with citations in TypeScript”**:

- English: https://sascha-ms.de/en/rag-ollama-typescript
- German: https://sascha-ms.de/2026/5407-rag-mit-ollama

Builds on [`ollama-embeddings-search`](../ollama-embeddings-search): Markdown notes are split into
sections and embedded locally with `embeddinggemma`. For every question, the best sections are
numbered, sent to a local chat model (`qwen3.5:4b` by default) and the JSON answer is checked:
shape via Zod, citations against the sources that were really in the context. If no section
reaches the minimum similarity, the chat model is not called at all.

## Files

| File | Purpose |
| --- | --- |
| `src/chunk.ts`, `src/vector.ts`, `src/embed.ts`, `src/store.ts` | Chunking, cosine similarity, `/api/embed`, JSON index (from the embeddings example) |
| `src/index-notes.ts`, `src/search.ts` | CLI: build the index, plain semantic search |
| `src/answer-schema.ts` | Zod schema of the answer, converted to JSON Schema for `format` |
| `src/context.ts` | Numbered sources with a character budget |
| `src/prompt.ts` | System prompt and user message |
| `src/answer.ts` | Retrieval, threshold, `/api/chat`, citation check |
| `src/ask.ts` | CLI: ask one question |
| `src/score.ts`, `src/eval.ts`, `eval/questions.json` | Small evaluation: retrieval, citations, abstention |
| `test/*.test.ts` | 16 tests with Node's test runner and a fake Ollama server |
| `notes/` | Three sample notes |

## Run

```bash
ollama pull embeddinggemma
ollama pull qwen3.5:4b
npm install
npm test                # 16 tests, no Ollama needed
npm run index           # builds notes-index.json from ./notes
npm run ask -- "How do I prevent an order from being created twice?"
npm run ask -- "Which Kubernetes version do we run in production?"   # should abstain
npm run eval            # runs eval/questions.json
```

Environment variables: `OLLAMA_HOST`, `EMBED_MODEL` (default `embeddinggemma`), `EMBED_DIMS`
(default `256`), `CHAT_MODEL` (default `qwen3.5:4b`), `MIN_SCORE` (default `0.35`), `INDEX_FILE`.

`notes-index.json` contains the text of your notes in plain text – keep it out of Git.

Tested with Node.js 22, TypeScript 7.0, tsx 4.23, Zod 4.6 and ollama-js 0.6.4 (unit tests against a
fake server; answer quality depends on your model and notes).
