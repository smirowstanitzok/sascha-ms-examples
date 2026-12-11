# Git worktrees for AI agents

A small TypeScript CLI that creates one git worktree per AI coding agent, assigns each worktree its own dev-server port, copies ignored files such as `.env` listed in `.worktreeinclude`, and cleans up without losing unmerged work.

- English article: https://sascha-ms.de/en/git-worktrees-ai-agents
- German article: https://sascha-ms.de/2026/5540-git-worktrees-ki-agenten

## Files

| File | Purpose |
| --- | --- |
| `src/worktree-lib.ts` | Pure helpers: parse `git worktree list --porcelain`, parse `.worktreeinclude`, pick a free port, validate names |
| `src/agent-worktree.ts` | CLI with `create`, `list` and `remove` |
| `test/worktree-lib.test.ts` | Unit tests with `node:test` |

## Run

```bash
npm install
npm run typecheck
npm test
```

Use it inside your own repository (copy `src/` to e.g. `scripts/` and add `.env.worktree` to `.gitignore`):

```bash
npx tsx scripts/agent-worktree.ts create rates --base=main
npx tsx scripts/agent-worktree.ts list
npx tsx scripts/agent-worktree.ts remove rates
```

Worktrees are created next to the repository in `../<repo>-agents/<name>` on branches named `agent/<name>`.

## Tested with

Node.js 22, Git 2.43, TypeScript 5.9, tsx 4.
