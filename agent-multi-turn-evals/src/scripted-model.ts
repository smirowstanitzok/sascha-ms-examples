// src/scripted-model.ts
import type { ModelPort, ModelRequest, ModelTurn } from "./model.js";

// Stand-in model for tests: returns prepared responses in order
export class ScriptedModel implements ModelPort {
  private i = 0;
  readonly requests: ModelRequest[] = [];
  constructor(private readonly turns: ModelTurn[]) {}

  async next(request: ModelRequest): Promise<ModelTurn> {
    this.requests.push(structuredClone(request));
    const turn = this.turns[this.i++];
    if (!turn) throw new Error(`Script ended after ${this.turns.length} responses`);
    return turn;
  }
}

const usage = { inputTokens: 100, outputTokens: 20 };

export const say = (text: string): ModelTurn => ({
  stopReason: "end_turn",
  message: { role: "assistant", content: [{ text }] },
  usage,
});

export const useTool = (name: string, input: Record<string, unknown>): ModelTurn => ({
  stopReason: "tool_use",
  message: {
    role: "assistant",
    content: [{ toolUse: { toolUseId: `t-${name}-${Math.random().toString(36).slice(2, 8)}`, name, input: input as never } }],
  },
  usage,
});
