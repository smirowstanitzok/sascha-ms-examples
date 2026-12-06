// src/bedrock-model.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message as BedrockMessage,
} from '@aws-sdk/client-bedrock-runtime';
import type { Message, Model, ModelTurn, ToolSpec } from './types.ts';

// Adapter for real models via the Amazon Bedrock Converse API
export class BedrockModel implements Model {
  private client: BedrockRuntimeClient;
  private modelId: string;

  constructor(modelId: string, region = process.env.AWS_REGION ?? 'eu-central-1') {
    this.client = new BedrockRuntimeClient({ region });
    this.modelId = modelId;
  }

  async next(system: string, messages: Message[], tools: ToolSpec[]): Promise<ModelTurn> {
    const response = await this.client.send(
      new ConverseCommand({
        modelId: this.modelId,
        system: [{ text: system }],
        messages: toBedrock(messages),
        toolConfig: {
          tools: tools.map((t) => ({
            toolSpec: { name: t.name, description: t.description, inputSchema: { json: t.parameters as never } },
          })),
        },
        inferenceConfig: { maxTokens: 1024, temperature: 0.7 },
      }),
    );

    const blocks = response.output?.message?.content ?? [];
    const text = blocks.map((b) => b.text ?? '').join('').trim();
    const toolCalls = blocks
      .filter((b) => b.toolUse)
      .map((b) => ({
        id: b.toolUse!.toolUseId,
        name: b.toolUse!.name ?? '',
        args: (b.toolUse!.input ?? {}) as Record<string, unknown>,
      }));
    return { text, toolCalls };
  }
}

function toBedrock(messages: Message[]): BedrockMessage[] {
  const out: BedrockMessage[] = [];
  for (const m of messages) {
    let role: 'user' | 'assistant';
    let content: ContentBlock[];
    if (m.role === 'user') {
      role = 'user';
      content = [{ text: m.text }];
    } else if (m.role === 'assistant') {
      role = 'assistant';
      content = [
        ...(m.text ? [{ text: m.text }] : []),
        ...m.toolCalls.map((c) => ({ toolUse: { toolUseId: c.id, name: c.name, input: c.args as never } })),
      ];
    } else {
      role = 'user';
      content = [{ toolResult: { toolUseId: m.toolUseId, content: [{ text: m.content }] } }];
    }
    // Keep roles alternating: merge consecutive blocks of the same role
    const last = out.at(-1);
    if (last && last.role === role) last.content = [...(last.content ?? []), ...content];
    else out.push({ role, content });
  }
  return out;
}
