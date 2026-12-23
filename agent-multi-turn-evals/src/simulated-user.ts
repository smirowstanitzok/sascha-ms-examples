// src/simulated-user.ts
import type { Message } from "@aws-sdk/client-bedrock-runtime";
import type { ModelPort } from "./model.js";

export const DONE = "[DONE]";
export const GIVE_UP = "[GIVE_UP]";

export type Persona = {
  name: string;
  goal: string; // what the person wants to achieve
  opening: string; // first message, fixed
  facts: Record<string, string>; // knowledge she only shares when asked
  behaviour: string[]; // how she behaves
};

export type Line = { speaker: "customer" | "agent"; text: string };

function systemPrompt(p: Persona): string {
  const facts = Object.entries(p.facts).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  return [
    `You play ${p.name}, a customer of the Spoke bike rental. You are NOT the assistant.`,
    `Your goal: ${p.goal}`,
    `What you know (only share it when the assistant asks for it):\n${facts}`,
    `How you behave:\n${p.behaviour.map((b) => `- ${b}`).join("\n")}`,
    "Do not invent any other data. If you do not know something, say so.",
    "Answer in one or two short sentences, the way people write in a chat.",
    `Once your goal is reached, answer only with ${DONE}.`,
    `If you get nowhere after several attempts, answer only with ${GIVE_UP}.`,
  ].join("\n\n");
}

export class SimulatedUser {
  constructor(
    private readonly model: ModelPort,
    readonly persona: Persona,
  ) {}

  // Swap roles: from the simulator's point of view, the agent is the "user".
  async reply(lines: Line[]): Promise<{ text: string; tokens: number }> {
    const messages: Message[] = [
      // Kick-off message so the simulator's conversation starts with "user"
      { role: "user", content: [{ text: "Start the conversation." }] },
      ...lines.map((l): Message => ({
        role: l.speaker === "customer" ? "assistant" : "user",
        content: [{ text: l.text }],
      })),
    ];
    const res = await this.model.next({ system: systemPrompt(this.persona), messages, tools: [] });
    const text = (res.message.content ?? []).map((b) => b.text ?? "").join("").trim();
    return { text, tokens: res.usage.inputTokens + res.usage.outputTokens };
  }
}
