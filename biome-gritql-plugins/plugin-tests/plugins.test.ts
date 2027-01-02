// plugin-tests/plugins.test.ts
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

type Diagnostic = {
  severity: string;
  message: string;
  category: string;
  location: { path: string; start: { line: number } };
};

// Separate configuration for the fixtures, so the real biome.json stays untouched.
const testDir = fileURLToPath(new URL("./", import.meta.url));

function lintFixtures(): Diagnostic[] {
  let output: string;
  try {
    const args = ["biome", "lint", "--only=plugin", "--config-path=biome.fixtures.json", "--reporter=json"];
    output = execFileSync("npx", args, {
      cwd: testDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch (error) {
    // Biome exits with code 1 as soon as it finds errors. The JSON output is still in stdout.
    output = (error as { stdout: string }).stdout;
  }
  return JSON.parse(output).diagnostics;
}

const diagnostics = lintFixtures();
const findingsIn = (file: string, text: string) =>
  diagnostics.filter((d) => d.location.path.endsWith(file) && d.message.includes(text));

test("reports imports, require and dynamic imports of AWS SDK v2", () => {
  assert.equal(findingsIn("bad.ts", "AWS SDK v2").length, 2);
  assert.equal(findingsIn("bad-function.ts", "AWS SDK v2").length, 2);
});

test("warns about SDK clients inside the handler, arrow function or function declaration", () => {
  const arrow = findingsIn("bad.ts", "SDK clients");
  const fn = findingsIn("bad-function.ts", "SDK clients");
  assert.equal(arrow.length, 1);
  assert.equal(fn.length, 1);
  assert.equal(arrow[0].severity, "warning");
});

test("forbids console.log in handlers", () => {
  assert.equal(findingsIn("bad.ts", "console.log").length, 1);
});

test("leaves clean code and test files alone", () => {
  assert.equal(findingsIn("good.ts", "").length, 0);
  assert.equal(findingsIn("good.test.ts", "").length, 0);
});

test("suggests a safe fix for indented JSON", () => {
  const found = findingsIn("pretty.ts", "Indented JSON");
  assert.equal(found.length, 1);
  assert.equal(found[0].location.start.line, 2);
});
