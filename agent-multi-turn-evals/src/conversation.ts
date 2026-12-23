// src/conversation.ts
import type { Message } from "@aws-sdk/client-bedrock-runtime";
import { agentReply, type ToolCall } from "./chat-agent.js";
import type { ModelPort } from "./model.js";
import type { ToolHandler } from "./rental.js";
import { DONE, GIVE_UP, SimulatedUser, type Line, type Persona } from "./simulated-user.js";

export type EndReason = "done" | "gave_up" | "max_turns" | "loop" | "agent_error";

export type Conversation = {
  lines: Line[];
  calls: ToolCall[];
  agentTurns: number;
  endReason: EndReason;
  tokens: { agent: number; user: number };
};

export async function runConversation(
  persona: Persona,
  agentModel: ModelPort,
  userModel: ModelPort,
  handlers: Record<string, ToolHandler>,
  maxAgentTurns = 6,
): Promise<Conversation> {
  const user = new SimulatedUser(userModel, persona);
  const history: Message[] = []; // the agent's view, including tool calls
  const lines: Line[] = [{ speaker: "customer", text: persona.opening }];
  const calls: ToolCall[] = [];
  const tokens = { agent: 0, user: 0 };
  history.push({ role: "user", content: [{ text: persona.opening }] });

  for (let turn = 1; turn <= maxAgentTurns; turn++) {
    const reply = await agentReply(agentModel, handlers, history, turn);
    calls.push(...reply.calls);
    tokens.agent += reply.tokens;
    if (reply.stopReason !== "end_turn") return { lines, calls, agentTurns: turn, endReason: "agent_error", tokens };

    // The same reply twice in a row: the conversation is going in circles
    const lastAgent = [...lines].reverse().find((l) => l.speaker === "agent");
    lines.push({ speaker: "agent", text: reply.text });
    if (lastAgent && lastAgent.text === reply.text) return { lines, calls, agentTurns: turn, endReason: "loop", tokens };

    const answer = await user.reply(lines);
    tokens.user += answer.tokens;
    if (answer.text.includes(DONE)) return { lines, calls, agentTurns: turn, endReason: "done", tokens };
    if (answer.text.includes(GIVE_UP)) return { lines, calls, agentTurns: turn, endReason: "gave_up", tokens };

    lines.push({ speaker: "customer", text: answer.text });
    history.push({ role: "user", content: [{ text: answer.text }] });
  }
  return { lines, calls, agentTurns: maxAgentTurns, endReason: "max_turns", tokens };
}
