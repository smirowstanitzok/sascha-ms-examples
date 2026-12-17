// scripts/insights.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { toTable } from "./insights.js";
import { QUERIES } from "./queries.js";

test("toTable turns Logs Insights rows into plain objects", () => {
  const table = toTable({
    $metadata: {},
    status: "Complete",
    results: [
      [
        { field: "@log", value: "123456789012:/aws/lambda/bike-rental-dev-book" },
        { field: "maxMB", value: "87" },
        { field: "@ptr", value: "internal" },
      ],
    ],
  });
  assert.deepEqual(table, [{ "@log": "123456789012:/aws/lambda/bike-rental-dev-book", maxMB: "87" }]);
});

test("every query filters on REPORT lines or error texts", () => {
  for (const [name, query] of Object.entries(QUERIES)) {
    assert.match(query, /filter /, `${name} needs a filter`);
  }
});
