// test/inventory.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { sortRows, summarize, toCsv, type FunctionRow } from "../src/inventory.js";

const rows: FunctionRow[] = [
  { region: "eu-central-1", functionName: "catalog", version: "$LATEST", runtime: "nodejs24.x", status: "ok" },
  { region: "eu-central-1", functionName: "reminder", version: "7", runtime: "nodejs20.x", status: "deprecated" },
  { region: "eu-west-1", functionName: "export", version: "$LATEST", runtime: "python3.11", status: "soon" },
];

test("sorts the most urgent first", () => {
  assert.deepEqual(sortRows(rows).map((r) => r.functionName), ["reminder", "export", "catalog"]);
});

test("CSV has a header and one line per function", () => {
  const csv = toCsv(rows).split("\n");
  assert.equal(csv.length, 4);
  assert.match(csv[0], /^region,function,version/);
});

test("summary leaves out green runtimes", () => {
  const s = summarize(rows);
  assert.match(s, /deprecated\s+nodejs20\.x\s+1/);
  assert.doesNotMatch(s, /nodejs24\.x/);
});
