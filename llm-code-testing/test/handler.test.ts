// test/handler.test.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  ThrottlingException,
} from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEventV2 } from "aws-lambda";
import { mockClient } from "aws-sdk-client-mock";
import { readFileSync, readdirSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { handler } from "../src/handler.js";

const bedrock = mockClient(BedrockRuntimeClient);

function event(body: unknown): APIGatewayProxyEventV2 {
  return { body: JSON.stringify(body) } as APIGatewayProxyEventV2;
}

function modelSays(text: string, stopReason = "end_turn") {
  bedrock.on(ConverseCommand).resolves({
    output: { message: { role: "assistant", content: [{ text }] } },
    stopReason: stopReason as "end_turn",
    usage: { inputTokens: 120, outputTokens: 30, totalTokens: 150 },
    metrics: { latencyMs: 400 },
    $metadata: {},
  });
}

beforeEach(() => {
  bedrock.reset();
  process.env.MODEL_ID = "test-model";
});

describe("handler", () => {
  it("sends the message with temperature 0 and a system prompt", async () => {
    modelSays('{"category":"booking","urgent":false,"summary":"Rebooking"}');
    await handler(event({ message: "Can I move my booking to Saturday?" }));

    const [call] = bedrock.commandCalls(ConverseCommand);
    const input = call.args[0].input;
    expect(input.modelId).toBe("test-model");
    expect(input.inferenceConfig?.temperature).toBe(0);
    expect(input.system?.[0].text).toContain("bike rental");
    expect(input.messages?.[0].content?.[0].text).toBe("Can I move my booking to Saturday?");
  });

  it("returns 503 instead of crashing when throttled", async () => {
    bedrock.on(ConverseCommand).rejects(
      new ThrottlingException({ message: "Too many requests", $metadata: {} }),
    );
    const res = await handler(event({ message: "Hello?" }));
    expect(res).toMatchObject({ statusCode: 503 });
  });

  it("uses the fallback when the answer was truncated", async () => {
    modelSays('{"category":"repair","urgent":tr', "max_tokens");
    const res = await handler(event({ message: "Brake is squeaking" }));
    expect(JSON.parse((res as { body: string }).body).category).toBe("other");
  });

  it("rejects empty messages without calling Bedrock", async () => {
    const res = await handler(event({ message: "  " }));
    expect(res).toMatchObject({ statusCode: 400 });
    expect(bedrock.commandCalls(ConverseCommand)).toHaveLength(0);
  });
});

// Recorded real answers as regression tests
const folder = new URL("./fixtures/", import.meta.url);
const cases = readdirSync(folder).filter((f) => f.endsWith(".json"));

describe.each(cases)("Fixture %s", (file) => {
  const testCase = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
  it("is classified as expected", async () => {
    modelSays(testCase.modelAnswer);
    const res = await handler(event({ message: testCase.message }));
    expect(JSON.parse((res as { body: string }).body)).toMatchObject(testCase.expected);
  });
});
