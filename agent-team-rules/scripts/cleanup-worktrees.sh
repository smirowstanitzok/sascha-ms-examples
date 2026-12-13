#!/usr/bin/env bash
# scripts/cleanup-worktrees.sh
# Removes local worktrees whose agent branch is already merged into main.
# Dry run by default; pass --apply to actually remove them.
set -euo pipefail

main="${MAIN_BRANCH:-main}"
apply="${1:-}"

merged=$(git branch --merged "$main" --format='%(refname:short)' | grep '^agent/' || true)

git worktree list --porcelain | awk '
  /^worktree / { path = substr($0, 10) }
  /^branch /   { sub("refs/heads/", "", $2); print path "\t" $2 }
' | while IFS=$'\t' read -r path branch; do
  if grep -qxF "$branch" <<< "$merged"; then
    if [[ "$apply" == "--apply" ]]; then
      git worktree remove "$path" && git branch -d "$branch"
      echo "removed: $path ($branch)"
    else
      echo "would remove: $path ($branch)"
    fi
  fi
done

git worktree prune
