// src/agent.ts
import type { ContentBlock, Message } from "@aws-sdk/client-bedrock-runtime";
import type { ModelPort } from "./model.js";
import { SYSTEM_PROMPT, toolSpecs, type ToolHandler } from "./rental.js";

export type ToolCall = { name: string; input: Record<string, unknown>; ok: boolean; output: unknown };
export type Transcript = {
  answer: string;
  stopReason: string;
  steps: number;
  calls: ToolCall[];
  tokens: number;
  messages: Message[];
};

export async function runAgent(
  model: ModelPort,
  handlers: Record<string, ToolHandler>,
  question: string,
  maxSteps = 6,
): Promise<Transcript> {
  const messages: Message[] = [{ role: "user", content: [{ text: question }] }];
  const calls: ToolCall[] = [];
  let tokens = 0;

  for (let step = 1; step <= maxSteps; step++) {
    const turn = await model.next({ system: SYSTEM_PROMPT, messages, tools: toolSpecs });
    tokens += turn.usage.inputTokens + turn.usage.outputTokens;
    messages.push(turn.message);

    if (turn.stopReason !== "tool_use") {
      const answer = (turn.message.content ?? []).map((b) => b.text ?? "").join("").trim();
      return { answer, stopReason: turn.stopReason, steps: step, calls, tokens, messages };
    }

    const results: ContentBlock[] = [];
    for (const block of turn.message.content ?? []) {
      if (!block.toolUse) continue;
      const name = block.toolUse.name ?? "";
      const input = (block.toolUse.input ?? {}) as Record<string, unknown>;
      try {
        const handler = handlers[name];
        if (!handler) throw new Error(`Tool ${name} does not exist`);
        const output = handler(input);
        calls.push({ name, input, ok: true, output });
        results.push({
          toolResult: { toolUseId: block.toolUse.toolUseId, content: [{ json: { result: output } }], status: "success" },
        } as ContentBlock);
      } catch (err) {
        const message = (err as Error).message;
        calls.push({ name, input, ok: false, output: message });
        results.push({
          toolResult: { toolUseId: block.toolUse.toolUseId, content: [{ text: message }], status: "error" },
        } as ContentBlock);
      }
    }
    messages.push({ role: "user", content: results });
  }

  // Do not throw: hitting the limit is a result the grader evaluates
  return { answer: "", stopReason: "max_steps", steps: maxSteps, calls, tokens, messages };
}
