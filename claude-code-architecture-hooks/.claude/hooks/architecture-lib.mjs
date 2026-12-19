// .claude/hooks/architecture-lib.mjs
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

// Reads the JSON that Claude Code passes to the hook via stdin
export async function readHookInput() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  return JSON.parse(raw || "{}");
}

export function projectDirFrom(input) {
  return process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
}

// Runs dependency-cruiser and returns violations including the rule comment
export function checkArchitecture(projectDir, targets) {
  const cli = path.join(projectDir, "node_modules", "dependency-cruiser", "bin", "dependency-cruiser.mjs");
  if (!existsSync(cli)) {
    return { setupError: "dependency-cruiser is not installed. Please run npm install first." };
  }
  const result = spawnSync(
    process.execPath,
    [cli, "--config", ".dependency-cruiser.cjs", "--output-type", "json", ...targets],
    { cwd: projectDir, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 },
  );
  if (!result.stdout) {
    return { setupError: `dependency-cruiser returned no output: ${result.stderr.trim()}` };
  }
  const { summary } = JSON.parse(result.stdout);
  const comments = new Map(summary.ruleSetUsed.forbidden.map((rule) => [rule.name, rule.comment ?? ""]));
  const violations = summary.violations.filter((v) => v.rule.severity === "error");
  return { modules: summary.totalCruised, violations, comments };
}

// Builds a message an AI agent can act on
export function describeViolations(violations, comments) {
  const lines = violations.map((v) => {
    const route = v.type === "cycle"
      ? [v.from, ...v.cycle.map((c) => c.name)].join(" → ")
      : `${v.from} → ${v.to}`;
    return `- Rule ${v.rule.name}: ${route}\n  Why and how to fix: ${comments.get(v.rule.name)}`;
  });
  return [
    `Architecture rule violated (${violations.length}):`,
    ...lines,
    "Adjust your code so that the rule is met.",
    "Do not change the rules in .dependency-cruiser.cjs without asking first.",
  ].join("\n");
}
