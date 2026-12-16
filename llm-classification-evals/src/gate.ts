// src/gate.ts
import type { Label } from "./labels.js";
import type { EvalReport } from "./metrics.js";

export interface Thresholds {
  minMacroF1: number;
  maxInvalidRate: number;
  minRecall: Partial<Record<Label, number>>; // only for classes where errors hurt
}

// Checks the weakest run against the thresholds and returns all violations.
export function checkThresholds(reports: EvalReport[], t: Thresholds): string[] {
  const problems: string[] = [];
  const worst = (pick: (r: EvalReport) => number) => Math.min(...reports.map(pick));

  const macroF1 = worst((r) => r.macroF1);
  if (macroF1 < t.minMacroF1) {
    problems.push(`Macro F1 ${macroF1.toFixed(3)} is below ${t.minMacroF1}`);
  }

  const invalid = Math.max(...reports.map((r) => r.invalidRate));
  if (invalid > t.maxInvalidRate) {
    problems.push(`Share of invalid answers ${invalid.toFixed(3)} is above ${t.maxInvalidRate}`);
  }

  for (const [label, min] of Object.entries(t.minRecall) as [Label, number][]) {
    const recall = worst((r) => r.perClass.find((c) => c.label === label)?.recall ?? 0);
    if (recall < min) {
      problems.push(`Recall for "${label}" ${recall.toFixed(3)} is below ${min}`);
    }
  }
  return problems;
}

export function formatReport(report: EvalReport): string {
  const pct = (n: number) => (n * 100).toFixed(1).padStart(6) + " %";
  const lines = [
    `Examples: ${report.total}   Accuracy: ${pct(report.accuracy)}   Macro F1: ${pct(report.macroF1)}`,
    "",
    "Class       Precision    Recall        F1  Support",
    ...report.perClass.map(
      (c) => `${c.label.padEnd(10)} ${pct(c.precision)} ${pct(c.recall)} ${pct(c.f1)}   ${String(c.support).padStart(6)}`,
    ),
    "",
    "Confusion matrix (row = actual, column = predicted)",
  ];
  const columns = Object.keys(report.matrix.booking);
  lines.push("".padEnd(11) + columns.map((c) => c.slice(0, 9).padStart(10)).join(""));
  for (const [gold, row] of Object.entries(report.matrix)) {
    lines.push(gold.padEnd(11) + columns.map((c) => String(row[c as keyof typeof row]).padStart(10)).join(""));
  }
  return lines.join("\n");
}
