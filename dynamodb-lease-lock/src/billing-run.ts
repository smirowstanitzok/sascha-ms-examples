// src/billing-run.ts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { Context } from "aws-lambda";
import { LeaseLock } from "./lease-lock";
import { saveRunResult } from "./fenced-write";

const tableName = process.env.LOCK_TABLE ?? "bike-rental-locks";
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const lock = new LeaseLock(db, { tableName, leaseMs: 60_000 });

// Placeholder for the real work: bill completed rentals.
async function createInvoices(signal: AbortSignal): Promise<number> {
  let count = 0;
  for (let batch = 0; batch < 5; batch++) {
    signal.throwIfAborted();
    await new Promise((r) => setTimeout(r, 200));
    count += 10;
  }
  return count;
}

export async function handler(_event: unknown, context: Context) {
  const day = new Date().toISOString().slice(0, 10);
  const outcome = await lock.withLock(
    "nightly-billing",
    context.awsRequestId,
    async (lease, signal) => {
      const invoices = await createInvoices(signal);
      await saveRunResult(db, tableName, day, lease.fence, invoices);
      return { fence: lease.fence, invoices };
    },
  );

  if (!outcome.acquired) {
    console.log(JSON.stringify({ msg: "Billing already running, skipped", day }));
    return { skipped: true };
  }
  console.log(JSON.stringify({ msg: "Billing finished", day, ...outcome.result }));
  return { skipped: false, ...outcome.result };
}
