// test/live.test.ts
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { describe, expect, it } from "vitest";
import { classify } from "../src/classify.js";

// Runs only with RUN_LIVE=1 and real AWS credentials
const live = process.env.RUN_LIVE === "1";
const modelId = process.env.MODEL_ID ?? "";

const goldenCases = [
  { message: "My tyre just burst while I'm out riding!", category: "repair", urgent: true },
  { message: "Why is there a cleaning fee on my invoice?", category: "billing", urgent: false },
  { message: "Can I cancel my reservation for Sunday?", category: "booking", urgent: false },
];

describe.skipIf(!live)("Live test against Bedrock", () => {
  const client = new BedrockRuntimeClient({});

  it.each(goldenCases)("classifies “$message”", async (c) => {
    const result = await classify(client, modelId, c.message);
    expect(result.category).toBe(c.category);
    expect(result.urgent).toBe(c.urgent);
  }, 30_000);
});
