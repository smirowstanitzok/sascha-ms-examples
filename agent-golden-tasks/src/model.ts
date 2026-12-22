// src/model.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type Message,
  type Tool,
} from "@aws-sdk/client-bedrock-runtime";

export type ModelRequest = { system: string; messages: Message[]; tools: Tool[] };
export type ModelTurn = {
  stopReason: string;
  message: Message;
  usage: { inputTokens: number; outputTokens: number };
};

// The agent loop only knows this interface: real model or recording
export interface ModelPort {
  next(request: ModelRequest): Promise<ModelTurn>;
}

export class BedrockModel implements ModelPort {
  constructor(
    private readonly client: BedrockRuntimeClient,
    private readonly modelId: string,
  ) {}

  async next({ system, messages, tools }: ModelRequest): Promise<ModelTurn> {
    const res = await this.client.send(
      new ConverseCommand({
        modelId: this.modelId,
        system: [{ text: system }],
        messages,
        toolConfig: { tools },
        inferenceConfig: { maxTokens: 1024 },
      }),
    );
    if (!res.output?.message) throw new Error("Response without message");
    return {
      stopReason: res.stopReason ?? "unknown",
      message: res.output.message,
      usage: { inputTokens: res.usage?.inputTokens ?? 0, outputTokens: res.usage?.outputTokens ?? 0 },
    };
  }
}
