// test/hooks.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

// Copy of the project so that tests never touch real source files
function copyProject() {
  const dir = mkdtempSync(path.join(tmpdir(), "hook-test-"));
  for (const entry of ["src", ".claude", ".dependency-cruiser.cjs", "tsconfig.json", "package.json"]) {
    cpSync(path.join(root, entry), path.join(dir, entry), { recursive: true });
  }
  symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"), "junction");
  return dir;
}

function runHook(dir, script, input) {
  return spawnSync(process.execPath, [path.join(dir, ".claude", "hooks", script)], {
    input: JSON.stringify({ cwd: dir, ...input }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
    encoding: "utf8",
  });
}

const violation = `import { InMemoryRentalRepository } from "../adapters/in-memory-rental-repository.js";\nexport const repo = new InMemoryRentalRepository();\n`;

test("PostToolUse lets clean changes pass", () => {
  const dir = copyProject();
  const res = runHook(dir, "check-architecture.mjs", {
    hook_event_name: "PostToolUse",
    tool_name: "Edit",
    tool_input: { file_path: path.join(dir, "src/domain/rental.ts") },
  });
  assert.equal(res.status, 0, res.stderr);
});

test("PostToolUse reports a violation with exit code 2 and the rule comment", () => {
  const dir = copyProject();
  writeFileSync(path.join(dir, "src/domain/shortcut.ts"), violation);
  const res = runHook(dir, "check-architecture.mjs", {
    hook_event_name: "PostToolUse",
    tool_name: "Write",
    tool_input: { file_path: path.join(dir, "src/domain/shortcut.ts") },
  });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /Rule domain-stays-pure/);
  assert.match(res.stderr, /ports\.ts/);
});

test("PostToolUse ignores files outside src", () => {
  const dir = copyProject();
  const res = runHook(dir, "check-architecture.mjs", {
    hook_event_name: "PostToolUse",
    tool_name: "Edit",
    tool_input: { file_path: path.join(dir, "README.md") },
  });
  assert.equal(res.status, 0);
});

test("Stop blocks the first time and informs the second time", () => {
  const dir = copyProject();
  writeFileSync(path.join(dir, "src/domain/shortcut.ts"), violation);

  const first = runHook(dir, "final-architecture-check.mjs", { hook_event_name: "Stop", stop_hook_active: false });
  const firstOut = JSON.parse(first.stdout);
  assert.equal(firstOut.decision, "block");
  assert.match(firstOut.reason, /domain-stays-pure/);

  const second = runHook(dir, "final-architecture-check.mjs", { hook_event_name: "Stop", stop_hook_active: true });
  const secondOut = JSON.parse(second.stdout);
  assert.equal(secondOut.decision, undefined);
  assert.match(secondOut.systemMessage, /still violated/);
});

test("PreToolUse blocks changes to the rules", () => {
  const dir = copyProject();
  const res = runHook(dir, "protect-guardrails.mjs", {
    hook_event_name: "PreToolUse",
    tool_name: "Edit",
    tool_input: { file_path: path.join(dir, ".dependency-cruiser.cjs") },
  });
  assert.equal(res.status, 2);
  assert.match(res.stderr, /guardrails/);
});

test("PreToolUse lets normal source files pass", () => {
  const dir = copyProject();
  const res = runHook(dir, "protect-guardrails.mjs", {
    hook_event_name: "PreToolUse",
    tool_name: "Write",
    tool_input: { file_path: path.join(dir, "src/domain/rental.ts") },
  });
  assert.equal(res.status, 0);
});
