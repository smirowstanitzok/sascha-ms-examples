// test/worktree-lib.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isValidName, nextFreePort, parseIncludeFile, parsePorcelain, readPort,
} from "../src/worktree-lib.ts";

test("parses the porcelain output of git worktree list", () => {
  const output = [
    "worktree /code/bike-rental-api",
    "HEAD 1a2b3c",
    "branch refs/heads/main",
    "",
    "worktree /code/bike-rental-api-agents/rates",
    "HEAD 4d5e6f",
    "branch refs/heads/agent/rates",
    "locked",
    "",
  ].join("\n");
  const result = parsePorcelain(output);
  assert.equal(result.length, 2);
  assert.equal(result[1].branch, "agent/rates");
  assert.equal(result[1].locked, true);
  assert.equal(result[0].locked, false);
});

test("ignores comments and blank lines in .worktreeinclude", () => {
  assert.deepEqual(parseIncludeFile("# secrets\n.env\n\n.env.local\n"), [".env", ".env.local"]);
});

test("assigns the lowest free port", () => {
  assert.equal(nextFreePort([]), 3001);
  assert.equal(nextFreePort([3001, 3002, 3004]), 3003);
});

test("rejects names containing path segments", () => {
  assert.equal(isValidName("rates"), true);
  assert.equal(isValidName("../main"), false);
  assert.equal(isValidName("Rates"), false);
});

test("reads the port from .env.worktree", () => {
  assert.equal(readPort("PORT=3002\nWORKTREE_NAME=rates\n"), 3002);
  assert.equal(readPort("WORKTREE_NAME=rates\n"), null);
});
