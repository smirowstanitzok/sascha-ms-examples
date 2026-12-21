// test/trust-befehle.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { trustBefehle } from "../scripts/trust-befehle.ts";

const workspaces = [
  { name: "@radverleih/leihpreis" },
  { name: "@radverleih/intern-tools", private: true },
];

test("private packages are skipped", () => {
  const befehle = trustBefehle(workspaces, { repo: "radverleih/pakete", workflow: "release.yml", erlaubt: "publish" });
  assert.equal(befehle.length, 1);
  assert.deepEqual(befehle[0].slice(0, 3), ["trust", "github", "@radverleih/leihpreis"]);
  assert.ok(befehle[0].includes("--allow-publish"));
  assert.ok(!befehle[0].includes("--allow-stage-publish"));
});

test("environment and both permissions", () => {
  const [args] = trustBefehle(workspaces, { repo: "radverleih/pakete", workflow: "release.yml", umgebung: "npm-release", erlaubt: "beides" });
  assert.deepEqual(args.slice(7, 9), ["--env", "npm-release"]);
  assert.ok(args.includes("--allow-publish") && args.includes("--allow-stage-publish"));
});

test("invalid repo format is rejected", () => {
  assert.throws(() => trustBefehle(workspaces, { repo: "https://github.com/x/y", workflow: "release.yml", erlaubt: "publish" }), /owner\/repo/);
});
