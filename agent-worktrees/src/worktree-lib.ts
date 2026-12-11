// src/worktree-lib.ts
export interface WorktreeInfo {
  path: string;
  head: string;
  branch: string | null;
  locked: boolean;
}

// Reads the output of `git worktree list --porcelain`
export function parsePorcelain(output: string): WorktreeInfo[] {
  const result: WorktreeInfo[] = [];
  for (const block of output.trim().split(/\n\s*\n/)) {
    if (!block.trim()) continue;
    const info: WorktreeInfo = { path: "", head: "", branch: null, locked: false };
    for (const line of block.split("\n")) {
      const [key, ...rest] = line.split(" ");
      const value = rest.join(" ");
      if (key === "worktree") info.path = value;
      if (key === "HEAD") info.head = value;
      if (key === "branch") info.branch = value.replace(/^refs\/heads\//, "");
      if (key === "locked") info.locked = true;
    }
    result.push(info);
  }
  return result;
}

// Reads .worktreeinclude: one file per line, # for comments
export function parseIncludeFile(content: string): string[] {
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
}

// Assigns the lowest free port starting at basePort
export function nextFreePort(usedPorts: number[], basePort = 3001): number {
  let port = basePort;
  while (usedPorts.includes(port)) port++;
  return port;
}

// Allows only simple names so no path can escape the worktree folder
export function isValidName(name: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,40}$/.test(name);
}

export function readPort(envContent: string): number | null {
  const match = envContent.match(/^PORT=(\d+)$/m);
  return match ? Number(match[1]) : null;
}
