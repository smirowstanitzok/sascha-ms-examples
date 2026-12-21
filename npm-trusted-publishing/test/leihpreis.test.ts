// test/leihpreis.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { leihpreis } from "../src/index.ts";

test("daily rate without e-bike", () => {
  assert.equal(leihpreis({ tarif: "tag", dauer: 2, eBike: false }), 3600);
});

test("hourly rate with e-bike surcharge", () => {
  assert.equal(leihpreis({ tarif: "stunde", dauer: 3, eBike: true }), 1800);
});

test("invalid duration is rejected", () => {
  assert.throws(() => leihpreis({ tarif: "tag", dauer: 0, eBike: false }), /integer/);
});
