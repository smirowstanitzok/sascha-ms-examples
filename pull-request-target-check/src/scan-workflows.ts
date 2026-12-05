// src/scan-workflows.ts
import { parse } from "yaml";

export type Severity = "ok" | "review" | "pwn-risk";

export interface Finding {
  file: string;
  severity: Severity;
  reasons: string[];
}

type Step = { uses?: string; run?: string; with?: Record<string, unknown> };
type Job = { steps?: Step[]; permissions?: unknown };
type Workflow = { on?: unknown; permissions?: unknown; jobs?: Record<string, Job> };

// Expressions that point to code from the pull request (possibly a fork)
const PR_HEAD_REF =
  /github\.event\.pull_request\.head\.(sha|ref|repo)|github\.head_ref|refs\/pull\//;

export function usesPullRequestTarget(on: unknown): boolean {
  if (typeof on === "string") return on === "pull_request_target";
  if (Array.isArray(on)) return on.includes("pull_request_target");
  if (on && typeof on === "object") return "pull_request_target" in on;
  return false;
}

export function scanWorkflow(file: string, source: string): Finding {
  const wf = (parse(source) ?? {}) as Workflow;
  if (!usesPullRequestTarget(wf.on)) {
    return { file, severity: "ok", reasons: [] };
  }

  const reasons: string[] = ["uses pull_request_target"];
  let pwnRisk = false;

  if (wf.permissions === undefined) {
    reasons.push("no top-level permissions block (token may have broad rights)");
  }

  for (const [jobName, job] of Object.entries(wf.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      const uses = step.uses ?? "";
      const withArgs = step.with ?? {};
      if (uses.startsWith("actions/checkout")) {
        const ref = String(withArgs.ref ?? "");
        const repo = String(withArgs.repository ?? "");
        if (PR_HEAD_REF.test(ref) || PR_HEAD_REF.test(repo)) {
          pwnRisk = true;
          reasons.push(`job "${jobName}": checkout of pull request code`);
        }
        if (withArgs["allow-unsafe-pr-checkout"] === true) {
          pwnRisk = true;
          reasons.push(`job "${jobName}": allow-unsafe-pr-checkout is enabled`);
        }
      }
      const run = step.run ?? "";
      if (/gh pr checkout|git fetch[^\n]*(pull\/|head)/.test(run)) {
        pwnRisk = true;
        reasons.push(`job "${jobName}": fetches pull request code in a run step`);
      }
    }
  }

  return { file, severity: pwnRisk ? "pwn-risk" : "review", reasons };
}
