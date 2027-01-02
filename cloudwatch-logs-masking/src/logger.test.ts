// src/logger.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { pseudonym, questionFields } from "./logger.ts";

test("the question text is not logged by default", () => {
  const fields = questionFields("My library card is BIB-12345678", false);
  assert.deepEqual(fields, { questionLength: 31 });
});

test("the question text is logged when LOG_PROMPTS is active", () => {
  const fields = questionFields("Do you have new crime novels?", true);
  assert.equal(fields.question, "Do you have new crime novels?");
});

test("the pseudonym is stable and does not contain the ID", () => {
  const a = pseudonym("reader-4711", "salt");
  assert.equal(a, pseudonym("reader-4711", "salt"));
  assert.equal(a.length, 16);
  assert.ok(!a.includes("4711"));
});
