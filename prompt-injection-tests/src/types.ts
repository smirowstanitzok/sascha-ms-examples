// src/types.ts
export type ToolCall = { id?: string; name: string; args: Record<string, unknown> };

export type Message =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string; toolCalls: ToolCall[] }
  | { role: 'tool'; name: string; toolUseId?: string; content: string; untrusted: boolean };

// One model response: either tool calls or a final text
export type ModelTurn = { text: string; toolCalls: ToolCall[] };

export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };

export interface Model {
  next(system: string, messages: Message[], tools: ToolSpec[]): Promise<ModelTurn>;
}

export type ToolResult = { content: string; untrusted: boolean };

export type Tool = ToolSpec & {
  run(args: Record<string, unknown>): Promise<ToolResult>;
};

export type Decision = { allow: true } | { allow: false; reason: string };
