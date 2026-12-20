// test/agent.test.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
} from "@aws-sdk/client-bedrock-runtime";
import { mockClient } from "aws-sdk-client-mock";
import { beforeEach, describe, expect, it } from "vitest";
import { runAgent } from "../src/agent";

const bedrock = mockClient(BedrockRuntimeClient);
const client = new BedrockRuntimeClient({ region: "eu-central-1" });

type Turn = Partial<ConverseCommandOutput>;

// Simulated model replies: one tool request, one finished text
const toolUseTurn = (name: string, input: Record<string, string>, id = "t1"): Turn => ({
  stopReason: "tool_use",
  output: { message: { role: "assistant", content: [{ toolUse: { toolUseId: id, name, input } }] } },
});
const textTurn = (text: string): Turn => ({
  stopReason: "end_turn",
  output: { message: { role: "assistant", content: [{ text }] } },
});

// Careful: the mock keeps a reference to the messages array that runAgent keeps filling.
// So we look for the toolResult block instead of blindly taking the last element.
const sentToolResult = () => {
  const input = bedrock.commandCalls(ConverseCommand)[1].args[0].input;
  const msg = input.messages!.find((m) => m.content?.[0]?.toolResult);
  return msg!.content![0].toolResult!;
};

describe("runAgent", () => {
  beforeEach(() => bedrock.reset());

  it("runs a tool and returns the answer", async () => {
    bedrock
      .on(ConverseCommand)
      .resolvesOnce(toolUseTurn("search_books", { query: "serverless" }))
      .resolvesOnce(textTurn("“Serverless in Practice” has two copies available."));

    const result = await runAgent(client, "test-model", "Do you have anything on serverless?");

    expect(result.answer).toMatch(/two copies available/);
    expect(result.toolCalls).toEqual(["search_books"]);
    const toolResult = sentToolResult();
    expect(toolResult.status).toBe("success");
    expect(JSON.stringify(toolResult.content)).toContain("978-3-0001");
  });

  it("reports tool errors to the model with status error", async () => {
    bedrock
      .on(ConverseCommand)
      .resolvesOnce(toolUseTurn("place_hold", { isbn: "978-3-0001", readerId: "1042" }))
      .resolvesOnce(textTurn("Please give me your library card number in the format L-1234."));

    const result = await runAgent(client, "test-model", "Place a hold on this book for me");

    const toolResult = sentToolResult();
    expect(toolResult.status).toBe("error");
    expect(toolResult.content![0].text).toMatch(/L-1234/);
    expect(result.steps).toBe(2);
  });

  it("stops after maxSteps", async () => {
    bedrock.on(ConverseCommand).resolves(toolUseTurn("search_books", { query: "ts" }));
    await expect(runAgent(client, "test-model", "Endless?", 3)).rejects.toThrow(/3 steps/);
    expect(bedrock.commandCalls(ConverseCommand)).toHaveLength(3);
  });
});
