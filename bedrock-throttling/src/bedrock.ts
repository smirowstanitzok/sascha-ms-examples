// src/bedrock.ts
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { MAX_TOKENS, type Task } from './max-tokens.js';

// One client per Lambda instance: rate limiter and retry quota apply per client.
export const bedrock = new BedrockRuntimeClient({
  retryMode: process.env.BEDROCK_RETRY_MODE ?? 'adaptive',
  maxAttempts: Number(process.env.BEDROCK_MAX_ATTEMPTS ?? '4'),
});

export interface BookInput {
  bookId: string;
  title: string;
  author: string;
  notes: string;
}

export async function writeBlurb(book: BookInput, task: Task = 'blurb'): Promise<string> {
  const modelId = process.env.MODEL_ID;
  if (!modelId) throw new Error('MODEL_ID is missing');

  const res = await bedrock.send(
    new ConverseCommand({
      modelId,
      system: [
        {
          text: 'You write short descriptions for the online catalog of a public library. At most 80 words, factual, no spoilers.',
        },
      ],
      messages: [
        {
          role: 'user',
          content: [{ text: `Title: ${book.title}\nAuthor: ${book.author}\nNotes: ${book.notes}` }],
        },
      ],
      inferenceConfig: { maxTokens: MAX_TOKENS[task], temperature: 0.3 },
    }),
  );

  const text = res.output?.message?.content?.find((c) => 'text' in c)?.text;
  if (!text) throw new Error(`Empty response for ${book.bookId}`);
  console.log(
    JSON.stringify({
      bookId: book.bookId,
      attempts: res.$metadata?.attempts,
      inputTokens: res.usage?.inputTokens,
      outputTokens: res.usage?.outputTokens,
    }),
  );
  return text.trim();
}
