// test/order-machine.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { allowedEvents, isFinal, transition, type OrderState } from "../src/order-machine.js";

const placed: OrderState = {
  orderId: "o-1",
  items: ["rye bread", "4 pretzels"],
  placedAt: "2026-12-04T07:00:00.000Z",
  status: "placed",
};

test("happy path: from placed to pickedUp", () => {
  const steps = [
    { type: "CONFIRM", pickupAt: "2026-12-05T08:00:00.000Z" },
    { type: "START_BAKING" },
    { type: "MARK_READY" },
    { type: "PICK_UP" },
  ] as const;

  let state: OrderState = placed;
  for (const event of steps) {
    const result = transition(state, event, "2026-12-05T07:30:00.000Z");
    assert.ok(result.ok, `${event.type} should be allowed in ${state.status}`);
    state = result.state;
  }
  assert.equal(state.status, "pickedUp");
  assert.ok(isFinal(state.status));
});

test("a forbidden transition is rejected instead of executed", () => {
  const result = transition(placed, { type: "PICK_UP" });
  assert.deepEqual(result, { ok: false, error: "INVALID_TRANSITION", from: "placed", event: "PICK_UP" });
});

test("cancelling removes fields that no longer fit", () => {
  const confirmed = transition(placed, { type: "CONFIRM", pickupAt: "2026-12-05T08:00:00.000Z" });
  assert.ok(confirmed.ok);
  const cancelled = transition(confirmed.state, { type: "CANCEL", reason: "appointment moved" }, "2026-12-04T09:00:00.000Z");
  assert.ok(cancelled.ok);
  assert.equal(cancelled.state.status, "cancelled");
  assert.equal("pickupAt" in cancelled.state, false);
});

test("allowedEvents returns the actions for the UI", () => {
  assert.deepEqual(allowedEvents("placed"), ["CONFIRM", "CANCEL"]);
  assert.deepEqual(allowedEvents("baking"), ["MARK_READY"]);
  assert.deepEqual(allowedEvents("noShow"), []);
});
