// test/scan-workflows.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { scanWorkflow, usesPullRequestTarget } from "../src/scan-workflows.ts";

test("detects the trigger as string, list and map", () => {
  assert.equal(usesPullRequestTarget("pull_request_target"), true);
  assert.equal(usesPullRequestTarget(["push", "pull_request_target"]), true);
  assert.equal(usesPullRequestTarget({ pull_request_target: null }), true);
  assert.equal(usesPullRequestTarget({ pull_request: null }), false);
});

test("ignores workflows without pull_request_target", () => {
  const finding = scanWorkflow("lint.yml", "on: pull_request\njobs: {}\n");
  assert.equal(finding.severity, "ok");
});

test("flags checkout of the pull request head as pwn risk", () => {
  const source = [
    "on: pull_request_target",
    "jobs:",
    "  preview:",
    "    steps:",
    "      - uses: actions/checkout@v7",
    "        with:",
    "          ref: ${{ github.event.pull_request.head.sha }}",
  ].join("\n");
  const finding = scanWorkflow("preview.yml", source);
  assert.equal(finding.severity, "pwn-risk");
  assert.match(finding.reasons.join("\n"), /checkout of pull request code/);
  assert.match(finding.reasons.join("\n"), /no top-level permissions block/);
});

test("flags gh pr checkout in a run step", () => {
  const source = [
    "on: { pull_request_target: {} }",
    "permissions: { contents: read }",
    "jobs:",
    "  build:",
    "    steps:",
    "      - run: gh pr checkout ${{ github.event.number }}",
  ].join("\n");
  assert.equal(scanWorkflow("build.yml", source).severity, "pwn-risk");
});

test("a metadata-only labeler needs review, not more", () => {
  const source = [
    "on:",
    "  pull_request_target:",
    "    types: [opened]",
    "permissions:",
    "  contents: read",
    "  pull-requests: write",
    "jobs:",
    "  label:",
    "    steps:",
    "      - uses: actions/labeler@v7",
  ].join("\n");
  const finding = scanWorkflow("labeler.yml", source);
  assert.equal(finding.severity, "review");
  assert.deepEqual(finding.reasons, ["uses pull_request_target"]);
});
