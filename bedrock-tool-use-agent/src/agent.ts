// src/agent.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message,
} from "@aws-sdk/client-bedrock-runtime";
import { toolHandlers, toolSpecs } from "./tools";

export type AgentResult = { answer: string; steps: number; toolCalls: string[] };

const SYSTEM_PROMPT =
  "You are the help desk assistant of a public library. Answer briefly in English. " +
  "Use the tools for questions about the collection and never invent books.";

export async function runAgent(
  client: BedrockRuntimeClient,
  modelId: string,
  question: string,
  maxSteps = 5,
): Promise<AgentResult> {
  const messages: Message[] = [{ role: "user", content: [{ text: question }] }];
  const toolCalls: string[] = [];

  for (let step = 1; step <= maxSteps; step++) {
    const response = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: SYSTEM_PROMPT }],
        messages,
        toolConfig: { tools: toolSpecs },
        inferenceConfig: { maxTokens: 1024, temperature: 0 },
      }),
    );

    const reply = response.output?.message;
    if (!reply) throw new Error("Response without message");
    // The model reply always goes into the history, including the toolUse blocks
    messages.push(reply);

    if (response.stopReason === "end_turn") {
      const answer = (reply.content ?? [])
        .map((block) => block.text ?? "")
        .join("")
        .trim();
      return { answer, steps: step, toolCalls };
    }

    if (response.stopReason !== "tool_use") {
      throw new Error(`Unexpected stopReason: ${response.stopReason}`);
    }

    // Run all tool requests of this turn, return the results in ONE user message
    const toolUses = (reply.content ?? []).filter((block) => block.toolUse);
    const results: ContentBlock[] = await Promise.all(
      toolUses.map(async ({ toolUse }) => {
        const name = toolUse!.name ?? "";
        toolCalls.push(name);
        const handler = toolHandlers[name];
        try {
          if (!handler) throw new Error(`Tool ${name} does not exist`);
          const output = await handler((toolUse!.input ?? {}) as Record<string, unknown>);
          return {
            toolResult: {
              toolUseId: toolUse!.toolUseId,
              content: [{ json: { result: output } }],
              status: "success",
            },
          } as ContentBlock;
        } catch (err) {
          // Errors go back to the model as text so it can correct itself
          return {
            toolResult: {
              toolUseId: toolUse!.toolUseId,
              content: [{ text: (err as Error).message }],
              status: "error",
            },
          } as ContentBlock;
        }
      }),
    );
    messages.push({ role: "user", content: results });
  }

  throw new Error(`No result after ${maxSteps} steps`);
}
