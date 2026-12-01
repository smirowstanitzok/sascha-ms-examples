// src/findings.ts
import type { OperationEvent } from "@aws-sdk/client-cloudformation";

export type Mode = "WARN" | "FAIL";

export interface Finding {
  control: string;
  mode: Mode;
  reason: string;
}

// Only findings from AWS-managed controls that actually found something
export function extractFindings(events: OperationEvent[]): Finding[] {
  return events
    .filter((e) => e.ValidationStatus === "FAILED")
    .filter((e) => (e.ValidationName ?? "").startsWith("AWS::Controls::"))
    .map((e) => ({
      control: e.ValidationName!,
      mode: e.ValidationFailureMode === "FAIL" ? "FAIL" : "WARN",
      reason: e.ValidationStatusReason ?? "(no reason provided)",
    }));
}

// strict = true: WARN findings also stop the pipeline or the agent
export function shouldBlock(findings: Finding[], strict: boolean): boolean {
  return findings.some((f) => f.mode === "FAIL" || strict);
}

export function formatFinding(f: Finding): string {
  const name = f.control.replace("AWS::Controls::", "");
  return `[${f.mode}] ${name}: ${f.reason}`;
}
