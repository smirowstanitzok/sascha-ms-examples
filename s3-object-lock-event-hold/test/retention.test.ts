// test/retention.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReleaseInput, buildStoreInput, contractKey, readLockSettings } from "../src/retention.js";

const contract = {
  contractId: "RV-2026-00042",
  customerId: "K-1001",
  bikeModel: "E-Trekking 500",
  monthlyFeeCents: 6900,
  signedAt: "2026-12-10T09:00:00Z",
};

test("store sets event hold, duration and checksum", () => {
  const input = buildStoreInput("archive", contract, { mode: "COMPLIANCE", holdDays: 2190 });
  assert.equal(input.Key, "contracts/RV-2026-00042.json");
  assert.equal(input.ObjectLockMode, "COMPLIANCE");
  assert.equal(input.ObjectLockEventHold, "ON");
  assert.equal(input.ObjectLockEventHoldDurationDays, 2190);
  assert.equal(input.ChecksumAlgorithm, "SHA256");
  assert.equal(input.IfNoneMatch, "*");
});

test("release only turns the hold off and sends no duration", () => {
  const input = buildReleaseInput("archive", "RV-2026-00042", "v1", "GOVERNANCE");
  assert.deepEqual(input.Retention, { Mode: "GOVERNANCE", EventHold: "OFF" });
  assert.equal(input.VersionId, "v1");
});

test("invalid contract numbers are rejected", () => {
  assert.throws(() => contractKey("../secret"), /Invalid contract number/);
});

test("missing settings fail fast", () => {
  assert.throws(() => readLockSettings({ LOCK_MODE: "WORM", HOLD_DAYS: "5" }), /LOCK_MODE/);
  assert.throws(() => readLockSettings({ LOCK_MODE: "COMPLIANCE", HOLD_DAYS: "0" }), /HOLD_DAYS/);
  assert.deepEqual(readLockSettings({ LOCK_MODE: "COMPLIANCE", HOLD_DAYS: "2190" }), { mode: "COMPLIANCE", holdDays: 2190 });
});
