# Testing AI agents: golden tasks with TypeScript and Vitest

Example code for the article
[Testing AI agents: golden tasks with TypeScript and Vitest](https://sascha-ms.de/en/testing-ai-agents-golden-tasks)
(German version: [KI-Agenten testen: Golden Tasks mit TypeScript und Vitest](https://sascha-ms.de/2026/6367-ki-agenten-testen)).

A booking assistant for the fictional bike rental "Spoke" runs a Bedrock Converse tool-use loop.
Golden tasks describe customer requests and what must hold afterwards; graders check the outcome,
required and forbidden tools, one hard rule (no blind bookings) and the step/token budget.

## Files

| File | Purpose |
|---|---|
| `src/rental.ts` | fictional rental: fresh in-memory state per trial, tool specs, tool handlers |
| `src/model.ts` | `ModelPort` interface and the Bedrock Converse implementation |
| `src/agent.ts` | agent loop that returns a transcript (calls, steps, tokens) |
| `src/graders.ts` | grader with partial score and `passHatK()` |
| `src/replay.ts` | record and replay model responses, with prompt hash and tool-result drift check |
| `src/run-evals.ts` | live run against Bedrock with k trials, Markdown report, `--record` |
| `evals/golden-tasks.ts` | the golden tasks (regression and capability) |
| `fixtures/*.json` | hand-written example recordings so the tests run without AWS |
| `test/*.test.ts` | replay tests for pull requests and tests for the graders |
| `ci/nightly-evals.yml` | GitHub Actions workflow for the nightly run (copy to `.github/workflows/`) |

## Run

```bash
npm install
npm run typecheck
npm test
```

Live run (needs AWS credentials and Bedrock access to a model with tool use):

```bash
export MODEL_ID=<inference profile ID>
npm run evals:record   # replace the example recordings with real ones
npm run evals          # 3 trials per task, writes eval-report.md
```

Tested with Node.js 22, @aws-sdk/client-bedrock-runtime 3.1195, TypeScript 7.1, Vitest 5.1 and tsx 4.23.
