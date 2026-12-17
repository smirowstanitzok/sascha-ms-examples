# Claude Code subagents: custom agents for review and tests

Example code for the article:

- English: [Claude Code subagents: custom agents for review and tests](https://sascha-ms.de/en/claude-code-subagents)
- German: [Claude Code Subagents: eigene Agenten für Review und Tests](https://sascha-ms.de/2026/5909-claude-code-subagents)

Three Claude Code subagents for a TypeScript serverless project (a fictional bike rental) and a small script that checks the frontmatter of all agent files, for example in CI.

## Files

| File | Purpose |
| --- | --- |
| `.claude/agents/code-reviewer.md` | Read-only reviewer for Lambda code (Sonnet) |
| `.claude/agents/test-writer.md` | Writes and fixes tests with the Node.js test runner (Sonnet) |
| `.claude/agents/iac-checker.md` | Checks `serverless.yml` against a checklist (Haiku, read-only) |
| `scripts/check-agents.ts` | Checks agent files: unknown fields, description, model, tools, team rules |
| `scripts/check-agents.test.ts` | Tests for the checker with `node:test` |

## Run

Requires Node.js 22.18 or later (built-in type stripping).

```bash
npm install
npm test
npm run check:agents
npm run typecheck
```

Expected output of `npm run check:agents`: `0 finding(s), 0 error(s)`.

To use the agents, copy `.claude/agents/` into your own repository. Claude Code picks up new agent files within a few seconds.

## Tested with

- Node.js 22.23
- yaml 2.9
- TypeScript 5.9
