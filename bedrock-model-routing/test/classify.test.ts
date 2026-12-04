// test/classify.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/classify.ts";

test("a simple summary goes to the small model", () => {
  const d = classify({ prompt: "Summarize this customer feedback in two sentences.", task: "summarize" });
  assert.equal(d.tier, "light");
});

test("an architecture question with reasoning goes to the large model", () => {
  const d = classify({ prompt: "Compare SQS and EventBridge for the bike rental, explain why, and list the trade-offs." });
  assert.equal(d.tier, "heavy");
  assert.ok(d.score >= 2);
});

test("an explicit choice wins", () => {
  const d = classify({ prompt: "Why? Explain step by step.", tier: "light" });
  assert.equal(d.tier, "light");
});
