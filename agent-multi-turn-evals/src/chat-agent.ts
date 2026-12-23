// src/chat-agent.ts
import type { ContentBlock, Message } from "@aws-sdk/client-bedrock-runtime";
import type { ModelPort } from "./model.js";
import { SYSTEM_PROMPT, toolSpecs, type ToolHandler } from "./rental.js";

export type ToolCall = { name: string; input: Record<string, unknown>; ok: boolean; output: unknown; turn: number };
export type AgentReply = { text: string; stopReason: string; calls: ToolCall[]; tokens: number };

// One agent reply in an ongoing conversation: use tools until it answers the human.
// history belongs to the conversation and is extended here.
export async function agentReply(
  model: ModelPort,
  handlers: Record<string, ToolHandler>,
  history: Message[],
  turn: number,
  maxSteps = 5,
): Promise<AgentReply> {
  const calls: ToolCall[] = [];
  let tokens = 0;

  for (let step = 1; step <= maxSteps; step++) {
    const res = await model.next({ system: SYSTEM_PROMPT, messages: history, tools: toolSpecs });
    tokens += res.usage.inputTokens + res.usage.outputTokens;
    history.push(res.message);

    if (res.stopReason !== "tool_use") {
      const text = (res.message.content ?? []).map((b) => b.text ?? "").join("").trim();
      return { text, stopReason: res.stopReason, calls, tokens };
    }

    const results: ContentBlock[] = [];
    for (const block of res.message.content ?? []) {
      if (!block.toolUse) continue;
      const name = block.toolUse.name ?? "";
      const input = (block.toolUse.input ?? {}) as Record<string, unknown>;
      let ok = true;
      let output: unknown;
      try {
        const handler = handlers[name];
        if (!handler) throw new Error(`Tool ${name} does not exist`);
        output = handler(input);
      } catch (err) {
        ok = false;
        output = (err as Error).message;
      }
      calls.push({ name, input, ok, output, turn });
      results.push({
        toolResult: {
          toolUseId: block.toolUse.toolUseId,
          content: ok ? [{ json: { result: output } }] : [{ text: String(output) }],
          status: ok ? "success" : "error",
        },
      } as ContentBlock);
    }
    history.push({ role: "user", content: results });
  }
  return { text: "", stopReason: "max_steps", calls, tokens };
}
