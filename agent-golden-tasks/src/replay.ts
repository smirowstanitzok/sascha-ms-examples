// src/replay.ts
import { createHash } from "node:crypto";
import type { ContentBlock } from "@aws-sdk/client-bedrock-runtime";
import type { ModelPort, ModelRequest, ModelTurn } from "./model.js";
import { SYSTEM_PROMPT, toolSpecs } from "./rental.js";

// turns: model responses; toolResults: what the agent sent back before each round
export type Recording = { promptHash: string; turns: ModelTurn[]; toolResults: (ContentBlock[] | null)[] };

// If the prompt or tool descriptions change, the recording no longer fits
export const promptHash = () =>
  createHash("sha256").update(SYSTEM_PROMPT + JSON.stringify(toolSpecs)).digest("hex").slice(0, 12);

const lastToolResults = (request: ModelRequest) => {
  const last = request.messages.at(-1);
  return last?.content?.some((b) => b.toolResult) ? structuredClone(last.content) : null;
};

export class ReplayModel implements ModelPort {
  private index = 0;
  constructor(private readonly recording: Recording) {
    if (recording.promptHash !== promptHash()) {
      throw new Error("Stale recording: prompt or tools have changed, please record again");
    }
  }
  async next(request: ModelRequest): Promise<ModelTurn> {
    const i = this.index++;
    // If the tools return something different today than during recording, the recording is worthless
    const expected = JSON.stringify(this.recording.toolResults[i] ?? null);
    const actual = JSON.stringify(lastToolResults(request));
    if (expected !== actual) {
      throw new Error(`Round ${i + 1}: tool result differs from the recording\nexpected: ${expected}\nreceived: ${actual}`);
    }
    const turn = this.recording.turns[i];
    if (!turn) throw new Error("Recording too short: the agent wants more rounds than recorded");
    return structuredClone(turn);
  }
}

export class RecordingModel implements ModelPort {
  private readonly turns: ModelTurn[] = [];
  private readonly toolResults: (ContentBlock[] | null)[] = [];
  constructor(private readonly inner: ModelPort) {}
  async next(request: ModelRequest): Promise<ModelTurn> {
    this.toolResults.push(lastToolResults(request));
    const turn = await this.inner.next(request);
    this.turns.push(structuredClone(turn));
    return turn;
  }
  toRecording(): Recording {
    return { promptHash: promptHash(), turns: this.turns, toolResults: this.toolResults };
  }
}
