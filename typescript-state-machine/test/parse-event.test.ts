// test/parse-event.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEvent } from "../src/parse-event.js";

test("accepts valid events", () => {
  assert.deepEqual(parseEvent({ type: "PICK_UP" }), { type: "PICK_UP" });
  assert.deepEqual(parseEvent({ type: "CANCEL", reason: "sick" }), { type: "CANCEL", reason: "sick" });
});

test("rejects incomplete or unknown events", () => {
  assert.equal(parseEvent({ type: "CONFIRM" }), undefined);
  assert.equal(parseEvent({ type: "CONFIRM", pickupAt: "tomorrow morning" }), undefined);
  assert.equal(parseEvent({ type: "DELETE" }), undefined);
  assert.equal(parseEvent("PICK_UP"), undefined);
});
