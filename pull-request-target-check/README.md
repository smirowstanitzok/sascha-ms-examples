# pull_request_target blocked: find and fix risky workflows

Example code for the article **“pull_request_target blocked: fix workflows by Dec 2”**:

- English: https://sascha-ms.de/en/pull-request-target-blocked
- German: https://sascha-ms.de/2026/1854-pull-request-target-blockiert

A small heuristic scanner in TypeScript that reads GitHub Actions workflow files, finds `pull_request_target` and flags typical “pwn request” patterns (checkout of pull request code, `gh pr checkout`, `git fetch` of PR refs, `allow-unsafe-pr-checkout`). Plus the reworked example workflows from the article.

## Files

| Path | What it is |
| --- | --- |
| `src/scan-workflows.ts` | Scanner logic: `usesPullRequestTarget()` and `scanWorkflow()` |
| `src/cli.ts` | Command line script, exit code 2 = pwn risk, 1 = review needed, 0 = nothing found |
| `test/scan-workflows.test.ts` | Tests with the Node.js test runner |
| `examples/workflows/pr-build.yml` | Unprivileged part: builds and tests PR code without secrets |
| `examples/workflows/pr-comment.yml` | Privileged part via `workflow_run`: only reads data, posts a comment |
| `examples/workflows/labeler.yml` | Legitimate `pull_request_target` use that only reads metadata |
| `examples/risky/` | Scanner input: a deliberately unsafe `preview.yml` (do not copy) and the labeler |

The example workflows live under `examples/` on purpose, so they never run in this repository. Copy them to `.github/workflows/` in your own project.

## Run it

Requires Node.js 22.18 or later (runs TypeScript files directly).

```bash
npm install
npm test
npm run typecheck
npm run scan:examples
node src/cli.ts ~/code/your-repo/.github/workflows
```

Expected output for `npm run scan:examples`:

```text
REVIEW  labeler.yml
  - uses pull_request_target
PWN-RISK  preview.yml
  - uses pull_request_target
  - no top-level permissions block (token may have broad rights)
  - job "preview": checkout of pull request code
```

The scanner is a heuristic: it does not catch multi-line shell tricks or composite actions that check out code internally. Use CodeQL for GitHub Actions for deeper checks.

## Tested with

Node.js 22.23, TypeScript 5.9 (`tsc --noEmit`), yaml 2.9.1, Node test runner (5 tests). The workflow files were parsed as valid YAML; they were not run on GitHub.
