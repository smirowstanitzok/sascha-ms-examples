// test/apply-event.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { applyEvent } from "../src/apply-event.js";
import type { OrderState } from "../src/order-machine.js";
import { VersionConflictError, type OrderStore, type StoredOrder } from "../src/order-store.js";

// In-memory fake store that performs the same version check as DynamoDB.
class MemoryStore implements OrderStore {
  private readonly items = new Map<string, StoredOrder>();
  // Runs before the next save() and simulates a concurrent writer.
  beforeNextSave?: () => void;

  async get(orderId: string) {
    return this.items.get(orderId);
  }
  async create(state: OrderState) {
    if (this.items.has(state.orderId)) throw new VersionConflictError(state.orderId);
    this.items.set(state.orderId, { state, version: 1 });
  }
  async save(state: OrderState, expectedVersion: number) {
    const hook = this.beforeNextSave;
    this.beforeNextSave = undefined;
    hook?.();
    const current = this.items.get(state.orderId);
    if (!current || current.version !== expectedVersion) throw new VersionConflictError(state.orderId);
    this.items.set(state.orderId, { state, version: expectedVersion + 1 });
  }
  forceSet(state: OrderState) {
    const current = this.items.get(state.orderId);
    this.items.set(state.orderId, { state, version: (current?.version ?? 0) + 1 });
  }
}

const placed: OrderState = { orderId: "o-2", items: ["stollen"], placedAt: "2026-12-04T07:00:00.000Z", status: "placed" };

test("saves the new state and increments the version", async () => {
  const store = new MemoryStore();
  await store.create(placed);
  const result = await applyEvent(store, "o-2", { type: "CONFIRM", pickupAt: "2026-12-06T09:00:00.000Z" });
  assert.ok(result.ok);
  assert.equal(result.version, 2);
  assert.equal((await store.get("o-2"))?.state.status, "confirmed");
});

test("re-read on conflict: cancellation wins, confirmation is rejected", async () => {
  const store = new MemoryStore();
  await store.create(placed);
  // While we try to confirm, the customer cancels at the same time.
  store.beforeNextSave = () =>
    store.forceSet({ ...placed, status: "cancelled", reason: "customer cancelled", cancelledAt: "2026-12-04T07:05:00.000Z" });

  const result = await applyEvent(store, "o-2", { type: "CONFIRM", pickupAt: "2026-12-06T09:00:00.000Z" });
  assert.deepEqual(result, {
    ok: false,
    error: "INVALID_TRANSITION",
    message: "CONFIRM is not allowed in status cancelled",
  });
});

test("unknown order returns NOT_FOUND", async () => {
  const result = await applyEvent(new MemoryStore(), "missing", { type: "PICK_UP" });
  assert.equal(result.ok, false);
  assert.equal(result.ok === false && result.error, "NOT_FOUND");
});
