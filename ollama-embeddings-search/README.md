# Ollama embeddings: local semantic search over Markdown notes

Example code for the article **“Ollama embeddings: semantic search with TypeScript”**:

- English: https://sascha-ms.de/en/ollama-embeddings-semantic-search
- German: https://sascha-ms.de/2026/5234-embeddings-mit-ollama

A small CLI that splits Markdown notes into sections, embeds them locally with
[Ollama](https://ollama.com) and `embeddinggemma`, stores the vectors in a JSON file
and answers questions by cosine similarity. No cloud, no vector database.

## Files

| File | Purpose |
| --- | --- |
| `src/chunk.ts` | Splits Markdown at H2/H3 headings, adds title and checksum |
| `src/vector.ts` | Cosine similarity, Matryoshka shortening, top-k |
| `src/embed.ts` | Calls `/api/embed` in batches, query/document prefixes |
| `src/store.ts` | Loads/saves the JSON index, reuses unchanged vectors |
| `src/index-notes.ts` | CLI: builds the index from a notes folder |
| `src/search.ts` | CLI: embeds a question and prints the best hits |
| `test/*.test.ts` | Tests with Node's test runner and a fake `/api/embed` server |
| `notes/` | Three sample notes |

## Run

```bash
ollama pull embeddinggemma
npm install
npm test                # 8 tests, no Ollama needed
npm run index           # builds notes-index.json from ./notes
npm run search -- "How do I prevent an order from being created twice?"
```

Environment variables: `OLLAMA_HOST`, `EMBED_MODEL` (default `embeddinggemma`),
`EMBED_DIMS` (default `256`, max `768`), `INDEX_FILE`.

`notes-index.json` contains the text of your notes in plain text – keep it out of Git.

Tested with Node.js 22, TypeScript 7.0, tsx 4.23 and ollama-js 0.6.4.
