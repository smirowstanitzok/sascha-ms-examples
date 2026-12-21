// test/batch-get.test.ts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchGetCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it } from "vitest";
import { backoffDelay, batchGetAll, chunk, keyId, uniqueKeys } from "../src/batch-get.js";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({ region: "eu-central-1" }));
const ddb = mockClient(doc);
const TABLE = "Tickets";
const noSleep = async () => {};

const keys = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ ticketCode: `TICKET-${String(i).padStart(4, "0")}` }));

beforeEach(() => ddb.reset());

describe("helpers", () => {
  it("splits lists into chunks", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("detects equal keys regardless of attribute order", () => {
    expect(keyId({ pk: "A", sk: 1 })).toBe(keyId({ sk: 1, pk: "A" }));
    expect(uniqueKeys([{ pk: "A" }, { pk: "B" }, { pk: "A" }])).toHaveLength(2);
  });

  it("keeps the delay below the cap", () => {
    for (let attempt = 1; attempt < 10; attempt++) {
      expect(backoffDelay(attempt, 50, 2_000)).toBeLessThan(2_000);
    }
  });
});

describe("batchGetAll", () => {
  it("splits 250 keys into three calls with at most 100 keys", async () => {
    ddb.on(BatchGetCommand).callsFake((input) => ({
      Responses: { [TABLE]: input.RequestItems[TABLE].Keys },
    }));

    const result = await batchGetAll(doc, TABLE, keys(250), { sleep: noSleep });

    const sizes = ddb
      .commandCalls(BatchGetCommand)
      .map((call) => call.args[0].input.RequestItems![TABLE].Keys!.length);
    expect(sizes).toEqual([100, 100, 50]);
    expect(result.items).toHaveLength(250);
    expect(result.unprocessedKeys).toEqual([]);
  });

  it("sends duplicate keys only once", async () => {
    ddb.on(BatchGetCommand).callsFake((input) => ({
      Responses: { [TABLE]: input.RequestItems[TABLE].Keys },
    }));

    await batchGetAll(doc, TABLE, [...keys(3), ...keys(3)], { sleep: noSleep });

    const sent = ddb.commandCalls(BatchGetCommand)[0].args[0].input.RequestItems![TABLE].Keys!;
    expect(sent).toHaveLength(3);
  });

  it("retries only the UnprocessedKeys", async () => {
    const all = keys(4);
    ddb
      .on(BatchGetCommand)
      .resolvesOnce({
        Responses: { [TABLE]: all.slice(0, 2) },
        UnprocessedKeys: { [TABLE]: { Keys: all.slice(2) } },
      })
      .resolvesOnce({ Responses: { [TABLE]: all.slice(2) } });

    const result = await batchGetAll(doc, TABLE, all, { sleep: noSleep });

    const calls = ddb.commandCalls(BatchGetCommand);
    expect(calls).toHaveLength(2);
    expect(calls[1].args[0].input.RequestItems![TABLE].Keys).toEqual(all.slice(2));
    expect(result.items).toHaveLength(4);
  });

  it("gives up after maxAttempts and reports the rest", async () => {
    const all = keys(2);
    ddb.on(BatchGetCommand).resolves({
      Responses: { [TABLE]: [] },
      UnprocessedKeys: { [TABLE]: { Keys: all } },
    });

    const waits: number[] = [];
    const result = await batchGetAll(doc, TABLE, all, {
      maxAttempts: 3,
      sleep: async (ms) => {
        waits.push(ms);
      },
    });

    expect(ddb.commandCalls(BatchGetCommand)).toHaveLength(3);
    expect(waits).toHaveLength(2);
    expect(result.unprocessedKeys).toEqual(all);
  });

  it("passes projection and placeholders to DynamoDB", async () => {
    ddb.on(BatchGetCommand).resolves({ Responses: { [TABLE]: [] } });

    await batchGetAll(doc, TABLE, keys(1), {
      projection: "ticketCode, #status",
      names: { "#status": "status" },
      consistentRead: true,
      sleep: noSleep,
    });

    const request = ddb.commandCalls(BatchGetCommand)[0].args[0].input.RequestItems![TABLE];
    expect(request.ProjectionExpression).toBe("ticketCode, #status");
    expect(request.ExpressionAttributeNames).toEqual({ "#status": "status" });
    expect(request.ConsistentRead).toBe(true);
  });
});
