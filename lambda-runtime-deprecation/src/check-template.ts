// src/check-template.ts
// CI guard: checks synthesized CloudFormation templates for runtimes
// whose deprecation is closer than --warn-days.
// Serverless Framework: .serverless/cloudformation-template-update-stack.json
// AWS CDK: cdk.out/*.template.json
import { readFileSync } from "node:fs";
import { classifyRuntime } from "./runtime-calendar.js";

export interface Finding {
  file: string;
  logicalId: string;
  runtime: string;
  status: string;
  daysToDeprecation?: number;
}

type Template = { Resources?: Record<string, { Type?: string; Properties?: Record<string, unknown> }> };

export function checkTemplate(file: string, template: Template, today = new Date(), warnDays = 180): Finding[] {
  const findings: Finding[] = [];
  for (const [logicalId, res] of Object.entries(template.Resources ?? {})) {
    if (res.Type !== "AWS::Lambda::Function") continue;
    const runtime = res.Properties?.Runtime;
    if (typeof runtime !== "string") continue; // container image or intrinsic function
    const c = classifyRuntime(runtime, today, warnDays);
    if (c.status !== "ok") {
      findings.push({ file, logicalId, runtime, status: c.status, daysToDeprecation: c.daysToDeprecation });
    }
  }
  return findings;
}

// Only run when started directly (not in tests)
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const wi = args.indexOf("--warn-days");
  const warnDays = wi > -1 ? Number(args.splice(wi, 2)[1]) : 180;
  const files = args;
  if (files.length === 0) {
    console.error("Usage: node dist/src/check-template.js [--warn-days 180] <template.json> ...");
    process.exit(2);
  }
  const findings = files.flatMap((f) => checkTemplate(f, JSON.parse(readFileSync(f, "utf8")) as Template, new Date(), warnDays));
  for (const f of findings) {
    const days = f.daysToDeprecation !== undefined ? ` (${f.daysToDeprecation} days until deprecation)` : "";
    console.error(`✗ ${f.file}: ${f.logicalId} uses ${f.runtime} – ${f.status}${days}`);
  }
  if (findings.length > 0) process.exit(1);
  console.log(`✓ ${files.length} template(s) checked, no runtime expiring within ${warnDays} days.`);
}
