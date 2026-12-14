// src/diff-budget.ts
// Compares the changes of a branch with the diff budget and off-limits paths.
// Input is the output of "git diff --numstat", format: added<TAB>deleted<TAB>path

export type DiffCheck = { ok: boolean; changed: number; violations: string[] };

// "infra/**" protects everything below infra/, "package-lock.json" exactly this file
export function matchesOffLimits(path: string, pattern: string): boolean {
  if (pattern.endsWith('/**')) return path.startsWith(pattern.slice(0, -2));
  if (pattern.endsWith('/')) return path.startsWith(pattern);
  return path === pattern;
}

export function checkDiff(numstat: string, budget: number, offLimits: string[]): DiffCheck {
  const violations: string[] = [];
  let changed = 0;

  for (const line of numstat.split('\n')) {
    if (!line.trim()) continue;
    const [added, deleted, ...rest] = line.split('\t');
    const path = rest.join('\t');
    // git shows binary files as "-", they do not count as lines
    if (added !== '-') changed += Number(added) + Number(deleted);
    else violations.push(`Binary file changed: ${path}`);

    for (const pattern of offLimits) {
      if (matchesOffLimits(path, pattern)) violations.push(`Off-limits path touched: ${path} (rule ${pattern})`);
    }
  }

  if (changed > budget) violations.push(`Diff budget exceeded: ${changed} of ${budget} lines.`);
  return { ok: violations.length === 0, changed, violations };
}
