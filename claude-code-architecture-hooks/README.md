# Architecture rules for AI agents with Claude Code hooks

Example code for the article [“Architecture rules for AI agents with Claude Code hooks”](https://sascha-ms.de/en/architecture-rules-ai-agents) (German version: [„Architekturregeln für KI-Agenten mit Claude Code Hooks“](https://sascha-ms.de/2026/6068-architekturregeln-fuer-ki-agenten)).

A small, made-up bike rental in TypeScript with three layers (`domain`, `application`, `adapters`). dependency-cruiser checks the allowed directions, and three Claude Code hooks turn the check into feedback for the agent:

- `PreToolUse` blocks edits to the rule file and the hooks
- `PostToolUse` checks every changed file and reports violations with exit code 2
- `Stop` checks the whole project and blocks once (`decision: "block"`), then informs the human

## Files

| File | Purpose |
| --- | --- |
| `.dependency-cruiser.cjs` | Architecture rules with comments that explain the fix |
| `.claude/settings.json` | Hook registration (exec form with `args`) |
| `.claude/hooks/architecture-lib.mjs` | Shared helpers: read stdin, run dependency-cruiser, format violations |
| `.claude/hooks/check-architecture.mjs` | PostToolUse hook |
| `.claude/hooks/final-architecture-check.mjs` | Stop hook |
| `.claude/hooks/protect-guardrails.mjs` | PreToolUse hook |
| `src/` | Example bike rental |
| `test/hooks.test.mjs` | Tests for all hooks with `node:test` |
| `AGENTS.md` | Short project rules for agents |

## Run

```bash
npm install
npm run typecheck
npm run arch
npm test
```

Try a deliberate violation:

```bash
printf 'import { InMemoryRentalRepository } from "../adapters/in-memory-rental-repository.js";\nexport const repo = new InMemoryRentalRepository();\n' > src/domain/shortcut.ts
echo "{\"cwd\":\"$PWD\",\"tool_name\":\"Write\",\"tool_input\":{\"file_path\":\"$PWD/src/domain/shortcut.ts\"}}" | node .claude/hooks/check-architecture.mjs
echo "Exit code: $?"
rm src/domain/shortcut.ts
```

## Tested with

- Node.js 22.23
- dependency-cruiser 18.9.1
- TypeScript 7.1.2
