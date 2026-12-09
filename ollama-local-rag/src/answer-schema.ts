// src/answer-schema.ts
import { z } from 'zod';

// The shape of the chat model's answer
export const RagAnswer = z.object({
  answered: z.boolean().describe('false if the sources do not answer the question'),
  answer: z.string().describe('Answer in English with citations like [1]'),
  sources: z.array(z.number().int().min(1).max(20)).describe('Numbers of the sources used'),
});
export type RagAnswer = z.infer<typeof RagAnswer>;

// The same schema as JSON Schema for Ollama's "format" parameter
export const ragJsonSchema = z.toJSONSchema(RagAnswer);
