# SSRF-safe web tool for AI agents (undici, Lambda, Bedrock)

Example code for the article:

- English: [SSRF in AI agents: build a safe web tool with undici](https://sascha-ms.de/en/ssrf-ai-agents)
- German: [SSRF bei KI-Agenten: Web-Tool sicher bauen mit undici](https://sascha-ms.de/2026/5038-ssrf-bei-ki-agenten)

A small public library runs a help desk assistant that may read public web pages, plus a link preview for its catalog. Both use `safeFetch`, which checks every URL shape, every resolved IP at connect time (DNS rebinding), every redirect hop, content type, size and time.

## Files

| File | Purpose |
| --- | --- |
| `src/net/blocked.ts` | Blocked IPv4/IPv6 ranges with `net.BlockList` |
| `src/net/guarded-dispatcher.ts` | undici `Agent` with a checking `lookup` |
| `src/net/safe-fetch.ts` | `safeFetch`: URL checks, manual redirects, limits |
| `src/tools/fetch-url-tool.ts` | `fetch_url` tool for the Bedrock Converse API |
| `src/handlers/ask-librarian.ts` | Agent loop with a cap on tool calls |
| `src/handlers/link-preview.ts` | HTTP API link preview |
| `test/safe-fetch.test.ts` | Local tests (no internet needed) |
| `serverless.yml` | Deployment with Serverless Framework v4 |

## Run

```bash
npm install
npm run typecheck
npm test
serverless deploy --param="modelId=<your model or inference profile ID>"
```

Tested with Node.js 22, undici 7.30, TypeScript 7.0 and `@aws-sdk/client-bedrock-runtime` 3.x. Lambda runtime: `nodejs24.x`.
