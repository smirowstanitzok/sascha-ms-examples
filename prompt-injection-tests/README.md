# Test prompt injection: guardrail tests for AI agents

Example code for the article
- English: [Test Prompt Injection: Guardrail Tests for AI Agents](https://sascha-ms.de/en/test-prompt-injection-ai-agents)
- German: [Prompt Injection testen: KI-Agenten im CI absichern](https://sascha-ms.de/2026/5081-prompt-injection-testen)

A fictional support agent for the “Seitenwind” bookshop with four tools (`fetch_page`, `lookup_order`, `send_email`, `create_refund`). A scripted, gullible model replays what a model that falls for each injection would do. The tests check that the guardrails in code stop it.

## Files

| File | Purpose |
| --- | --- |
| `src/types.ts` | Message, tool and model types |
| `src/tools.ts` | Fictional tools with a trust level per result |
| `src/policy.ts` | Guardrails: canary check, recipient check, host allowlist, human approval after taint, answer sanitizing |
| `src/agent.ts` | Agent loop that checks every tool call and wraps untrusted content |
| `src/bedrock-model.ts` | Optional adapter for real models via the Amazon Bedrock Converse API |
| `test/fixtures/cases.ts` | Five attack cases (HTML comment, invisible text, Markdown image, foreign host, order note) |
| `test/scripted-model.ts` | Gullible model that replays a script |
| `test/injection.test.ts` | Tests with `node:test` |
| `eval/run-eval.ts` | Measures how often a real model falls for the attacks |
| `ci-example/agent-security.yml` | GitHub Actions example (copy to `.github/workflows/`) |

## Run

```bash
npm install
npm run typecheck
npm test
```

Optional measurement with a real model (needs AWS credentials and Bedrock model access):

```bash
export AWS_REGION=eu-central-1
MODEL_ID=<your-inference-profile-id> RUNS=5 npm run eval
```

Tested with Node.js 22.23 (type stripping, no build step), TypeScript 5.9 and @aws-sdk/client-bedrock-runtime 3.x. Requires Node.js 22.18 or newer.
