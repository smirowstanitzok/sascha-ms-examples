# AI agents in the team: ground rules as scripts

Small helper scripts and a pull request template for teams that let several AI coding agents work in parallel.

- English article: https://sascha-ms.de/en/ai-agent-team-rules
- German article: https://sascha-ms.de/2026/5662-ki-agenten-im-team

## Files

| File | Purpose |
| --- | --- |
| `hooks/pre-push` | Git hook that rejects agent branches not named `agent/<owner>/<TICKET-123>-<short-text>` |
| `scripts/agent-wip.sh` | Open agent pull requests per owner (assignee), flags anyone above the WIP limit |
| `scripts/stale-agent-branches.sh` | Remote agent branches without a commit for more than N days |
| `scripts/cleanup-worktrees.sh` | Removes local worktrees whose agent branch is merged into `main` (dry run by default) |
| `pull_request_template.md` | PR template with an "agent involvement" section; copy it to `.github/` in your repository |

## Usage

```bash
# install the hook in your repository
cp hooks/pre-push /path/to/repo/.git/hooks/pre-push
chmod +x /path/to/repo/.git/hooks/pre-push

# inside your repository (needs gh auth login and jq)
./scripts/agent-wip.sh 2
./scripts/stale-agent-branches.sh 7
./scripts/cleanup-worktrees.sh          # dry run
./scripts/cleanup-worktrees.sh --apply  # really remove
```

Tested with Git 2.43, GitHub CLI 2.89 and jq 1.7 (bash 5).
