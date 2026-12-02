// test/lease-lock.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { mockClient } from "aws-sdk-client-mock";
import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { LeaseLock } from "../src/lease-lock";
import { saveRunResult, StaleFenceError } from "../src/fenced-write";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "eu-central-1" }));
const ddb = mockClient(db);
const conditionFailed = () =>
  new ConditionalCheckFailedException({ message: "The conditional request failed", $metadata: {} });

test("tryAcquire returns a lease with a fencing token", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).resolves({ Attributes: { fence: 34 } });
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 60_000, now: () => 1_000 });

  const lease = await lock.tryAcquire("nightly-billing", "run-a");

  assert.deepEqual(lease, { lockName: "nightly-billing", ownerId: "run-a", fence: 34, expiresAt: 61_000 });
  const input = ddb.commandCalls(UpdateCommand)[0].args[0].input;
  assert.equal(input.Key?.pk, "lock#nightly-billing");
  assert.match(String(input.ConditionExpression), /expiresAt < :now/);
});

test("tryAcquire returns null when the lock is taken", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).rejects(conditionFailed());
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 60_000 });
  assert.equal(await lock.tryAcquire("nightly-billing", "run-b"), null);
});

test("other errors are not swallowed", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).rejects(new Error("ProvisionedThroughputExceeded"));
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 60_000 });
  await assert.rejects(lock.tryAcquire("nightly-billing", "run-c"), /ProvisionedThroughput/);
});

test("withLock releases the lock even on errors", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).resolves({ Attributes: { fence: 7 } });
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 60_000 });

  await assert.rejects(
    lock.withLock("nightly-billing", "run-d", async () => {
      throw new Error("Billing broken");
    }),
    /Billing broken/,
  );

  const calls = ddb.commandCalls(UpdateCommand).map((c) => c.args[0].input.UpdateExpression);
  assert.equal(calls.at(-1), "REMOVE ownerId SET expiresAt = :zero");
});

test("withLock aborts when renewal fails", async () => {
  ddb.reset();
  ddb
    .on(UpdateCommand)
    .resolvesOnce({ Attributes: { fence: 8 } }) // tryAcquire
    .rejectsOnce(conditionFailed()) // renew: lease lost
    .rejects(conditionFailed()); // release: no longer ours
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 300 });

  await assert.rejects(
    lock.withLock(
      "nightly-billing",
      "run-e",
      async (_lease, signal) => {
        while (true) {
          signal.throwIfAborted();
          await new Promise((r) => setTimeout(r, 20));
        }
      },
      50,
    ),
    /Lease lost/,
  );
});

test("withLock skips the work when the lock is taken", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).rejects(conditionFailed());
  const lock = new LeaseLock(db, { tableName: "locks", leaseMs: 60_000 });
  let ran = false;
  const outcome = await lock.withLock("nightly-billing", "run-f", async () => {
    ran = true;
  });
  assert.deepEqual(outcome, { acquired: false });
  assert.equal(ran, false);
});

test("saveRunResult rejects stale fencing tokens", async () => {
  ddb.reset();
  ddb.on(UpdateCommand).rejects(conditionFailed());
  await assert.rejects(saveRunResult(db, "locks", "2026-12-02", 33, 50), StaleFenceError);
});
