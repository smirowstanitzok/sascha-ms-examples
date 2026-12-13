#!/usr/bin/env bash
# scripts/agent-wip.sh
# Shows open agent pull requests per human owner (assignee) and flags anyone above the WIP limit.
# Requires: GitHub CLI (gh auth login) and jq. Usage: ./agent-wip.sh [limit]
set -euo pipefail

limit="${1:-2}"

gh pr list --label agent --state open --limit 200 \
  --json number,title,assignees \
| jq -r --argjson limit "$limit" '
    map(. + {owner: (.assignees[0].login // "NO OWNER")})
    | group_by(.owner)
    | map({owner: .[0].owner, open: length, prs: (map("#\(.number)") | join(" "))})
    | sort_by(-.open)
    | .[]
    | "\(.owner)\t\(.open)\t\(if .owner == "NO OWNER" or .open > $limit then "CHECK" else "ok" end)\t\(.prs)"'
