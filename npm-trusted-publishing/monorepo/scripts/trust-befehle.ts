// scripts/trust-befehle.ts
export interface Workspace {
  name: string;
  private?: boolean;
}

export interface TrustOptionen {
  repo: string; // "owner/repo"
  workflow: string; // file name in .github/workflows
  umgebung?: string; // optional GitHub environment
  erlaubt: "publish" | "stage" | "beides";
}

/** Builds the `npm trust github` arguments for every public package. */
export function trustBefehle(workspaces: Workspace[], opt: TrustOptionen): string[][] {
  if (!/^[\w.-]+\/[\w.-]+$/.test(opt.repo)) {
    throw new Error(`repo must have the form owner/repo, got: ${opt.repo}`);
  }
  if (!/\.ya?ml$/.test(opt.workflow)) {
    throw new Error("workflow must be a file name ending in .yml or .yaml");
  }
  const rechte: string[] = [];
  if (opt.erlaubt !== "stage") rechte.push("--allow-publish");
  if (opt.erlaubt !== "publish") rechte.push("--allow-stage-publish");

  return workspaces
    .filter((w) => !w.private)
    .map((w) => [
      "trust", "github", w.name,
      "--file", opt.workflow,
      "--repo", opt.repo,
      ...(opt.umgebung ? ["--env", opt.umgebung] : []),
      ...rechte,
      "--yes",
    ]);
}
