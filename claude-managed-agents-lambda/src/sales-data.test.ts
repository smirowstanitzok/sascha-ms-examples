// src/sales-data.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isoWeek, getWeeklySales } from "./sales-data.ts";

test("isoWeek returns the ISO calendar week", () => {
  assert.equal(isoWeek(new Date(2026, 11, 2)), "2026-W49");
  assert.equal(isoWeek(new Date(2027, 0, 1)), "2026-W53");
});

test("getWeeklySales returns the week", () => {
  const res = getWeeklySales("2026-W49");
  assert.equal(res.week, "2026-W49");
  assert.ok(res.rows.length > 0);
});
