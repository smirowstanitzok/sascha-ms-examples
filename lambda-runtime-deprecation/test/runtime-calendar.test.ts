// test/runtime-calendar.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyRuntime } from "../src/runtime-calendar.js";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

test("nodejs24.x is fine in December 2026", () => {
  assert.equal(classifyRuntime("nodejs24.x", day("2026-12-03")).status, "ok");
});

test("nodejs22.x enters the 180-day window from December 2026", () => {
  const c = classifyRuntime("nodejs22.x", day("2026-12-03"));
  assert.equal(c.status, "soon");
  assert.ok((c.daysToDeprecation ?? 0) > 170);
});

test("nodejs20.x is already deprecated but not blocked yet", () => {
  assert.equal(classifyRuntime("nodejs20.x", day("2026-12-03")).status, "deprecated");
});

test("on 2027-07-29 new python3.11 functions are blocked", () => {
  assert.equal(classifyRuntime("python3.11", day("2027-07-29")).status, "create-blocked");
});

test("from 2027-08-31 updates for java17 (AL2) are blocked", () => {
  assert.equal(classifyRuntime("java17", day("2027-08-31")).status, "update-blocked");
});

test("java17.al2023 runs until 2029", () => {
  assert.equal(classifyRuntime("java17.al2023", day("2027-08-31")).status, "ok");
});

test("unknown runtimes are flagged", () => {
  assert.equal(classifyRuntime("nodejs16.x", day("2026-12-03")).status, "unknown");
});
