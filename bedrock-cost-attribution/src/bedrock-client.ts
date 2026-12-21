// src/bedrock-client.ts
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { buildRequestMetadata, type CallContext } from './metadata';

const client = new BedrockRuntimeClient({});

export interface ModelAnswer {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

// The only way to Bedrock: profile and metadata are added to every call here
export async function askModel(
  ctx: CallContext,
  system: string,
  prompt: string,
  maxTokens = 400,
): Promise<ModelAnswer> {
  const modelId = process.env.MODEL_ID;
  if (!modelId) {
    throw new Error('MODEL_ID is missing – expected the ARN of an application inference profile');
  }

  const response = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: system }],
      messages: [{ role: 'user', content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens },
      requestMetadata: buildRequestMetadata(ctx),
    }),
  );

  const text = (response.output?.message?.content ?? []).map((block) => block.text ?? '').join('');
  return {
    text,
    inputTokens: response.usage?.inputTokens ?? 0,
    outputTokens: response.usage?.outputTokens ?? 0,
  };
}
