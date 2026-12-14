# Tasks for AI agents: issue template and checks

An issue form for agent tasks and two small TypeScript scripts: one checks whether a task is ready for a coding agent, the other checks a pull request against the diff budget and off-limits paths from the linked issue.

- English article: https://sascha-ms.de/en/tasks-for-ai-agents
- German article: https://sascha-ms.de/2026/5700-aufgaben-fuer-ki-agenten

## Files

| File | Purpose |
| --- | --- |
| `templates/agent-task.yml` | GitHub issue form with goal, context, done when, off limits and diff budget; copy it to `.github/ISSUE_TEMPLATE/` |
| `src/parse-issue.ts` | Splits the Markdown body GitHub creates from an issue form into fields |
| `src/rules.ts` | Check rules for a good agent task (errors and hints) |
| `src/check-agent-task.ts` | CLI: reads an issue body from stdin and prints findings |
| `src/diff-budget.ts` | Compares `git diff --numstat` output with diff budget and off-limits paths |
| `src/check-diff-budget.ts` | CLI: checks the current diff against an issue file |
| `test/*.test.ts` | 9 tests with the Node.js test runner |
| `ci/agent-task-check.yml` | Example GitHub Actions workflow; copy it to `.github/workflows/` and adjust the path to the scripts |

## Usage

```bash
npm install
npm run typecheck
npm test

# check a task before handing it to an agent (needs gh auth login)
gh issue view 142 --json body -q .body | node src/check-agent-task.ts

# check the agent branch against the task
gh issue view 142 --json body -q .body > issue.md
git diff --numstat origin/main...HEAD | node src/check-diff-budget.ts issue.md
```

No runtime dependencies. TypeScript files run directly thanks to Node.js type stripping.

Tested with Node.js 22.23, TypeScript 5.9 and the built-in Node.js test runner (9 tests passing).
