// test/worker.test.ts
import type { SQSEvent, SQSRecord } from "aws-lambda";
import { describe, expect, it, vi } from "vitest";
import { createHandler, type Save } from "../src/worker.js";

function message(messageId: string, body: unknown, registrationId?: string): SQSRecord {
  return {
    messageId,
    receiptHandle: "rh",
    body: typeof body === "string" ? body : JSON.stringify(body),
    attributes: {
      ApproximateReceiveCount: "1",
      SentTimestamp: "1765101600000",
      SenderId: "AROAEXAMPLE",
      ApproximateFirstReceiveTimestamp: "1765101600100",
    },
    messageAttributes: registrationId
      ? { registrationId: { stringValue: registrationId, dataType: "String", stringListValues: [], binaryListValues: [] } }
      : {},
    md5OfBody: "",
    eventSource: "aws:sqs",
    eventSourceARN: "arn:aws:sqs:eu-central-1:123456789012:registrations",
    awsRegion: "eu-central-1",
  };
}

const valid = { name: "Jordan Runner", email: "Jordan@Example.org ", distance: "10km" };

describe("worker", () => {
  it("stores a valid registration with a normalized email", async () => {
    const save = vi.fn<Save>().mockResolvedValue("new");
    const event: SQSEvent = { Records: [message("m1", valid, "id-1")] };

    const response = await createHandler(save)(event);

    expect(response.batchItemFailures).toEqual([]);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ registrationId: "id-1", email: "jordan@example.org", distance: "10km" }),
    );
  });

  it("reports only the broken messages as failures", async () => {
    const save = vi.fn<Save>().mockResolvedValue("new");
    const event: SQSEvent = {
      Records: [message("m1", valid, "id-1"), message("m2", "not json", "id-2"), message("m3", valid)],
    };

    const response = await createHandler(save)(event);

    expect(response.batchItemFailures).toEqual([{ itemIdentifier: "m2" }, { itemIdentifier: "m3" }]);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("treats a duplicate delivery as success", async () => {
    const save = vi.fn<Save>().mockResolvedValue("already-exists");
    const response = await createHandler(save)({ Records: [message("m1", valid, "id-1")] });

    expect(response.batchItemFailures).toEqual([]);
  });

  it("returns the message when DynamoDB is unavailable", async () => {
    const save = vi.fn<Save>().mockRejectedValue(new Error("ProvisionedThroughputExceededException"));
    const response = await createHandler(save)({ Records: [message("m1", valid, "id-1")] });

    expect(response.batchItemFailures).toEqual([{ itemIdentifier: "m1" }]);
  });
});
