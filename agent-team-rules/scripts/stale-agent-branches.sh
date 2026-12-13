#!/usr/bin/env bash
# scripts/stale-agent-branches.sh
# Lists remote agent branches without a commit for more than N days (default 7).
# Usage: ./stale-agent-branches.sh [days]
set -euo pipefail

days="${1:-7}"
now=$(date +%s)
cutoff=$(( now - days * 86400 ))

git fetch --prune --quiet origin

git for-each-ref --format='%(refname:short) %(committerdate:unix) %(committername)' \
  refs/remotes/origin/agent/ \
| while read -r ref ts author; do
    if (( ts < cutoff )); then
      age=$(( (now - ts) / 86400 ))
      echo "${ref#origin/}  ${age} days without a commit (last: ${author})"
    fi
  done
