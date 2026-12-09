// src/answer.ts
import { Ollama } from 'ollama';
import { RagAnswer, ragJsonSchema } from './answer-schema.js';
import { buildContext, type SourceRef } from './context.js';
import { asQuery, defaultConfig, embedAll, type EmbedConfig } from './embed.js';
import { SYSTEM_PROMPT, userMessage } from './prompt.js';
import type { NoteIndex } from './store.js';
import { topK } from './vector.js';

export interface RagConfig {
  embed: EmbedConfig;
  chatModel: string;
  k: number;        // at most this many sections go into the context
  minScore: number; // below this a section counts as not relevant
  numCtx: number;   // context window of the chat model
}

export const defaultRagConfig: RagConfig = {
  embed: defaultConfig,
  chatModel: process.env.CHAT_MODEL ?? 'qwen3.5:4b',
  k: 4,
  minScore: Number(process.env.MIN_SCORE ?? 0.35),
  numCtx: 8192,
};

export interface RagResult {
  answered: boolean;
  answer: string;
  sources: SourceRef[]; // only the sources the model actually cited
  candidates: SourceRef[]; // all sections that were in the context
}

export const NO_SOURCES = 'I found nothing on that in your notes.';

export async function answerQuestion(question: string, index: NoteIndex, cfg = defaultRagConfig): Promise<RagResult> {
  // 1. Retrieval: embed the question and fetch the most similar sections
  const [q] = await embedAll([asQuery(question)], cfg.embed);
  const hits = topK(q, index.chunks.map((c) => ({ vector: c.vector, item: c })), cfg.k, cfg.minScore);

  // 2. Nothing relevant? Then we don't ask the chat model at all
  if (hits.length === 0) {
    return { answered: false, answer: NO_SOURCES, sources: [], candidates: [] };
  }

  // 3. Generation: sources plus question go to the local chat model
  const { text, sources } = buildContext(hits);
  const client = new Ollama({ host: cfg.embed.host });
  const res = await client.chat({
    model: cfg.chatModel,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage(question, text) },
    ],
    format: ragJsonSchema, // enforces the JSON shape
    think: false, // thinking off: faster, and the answer is plain JSON
    keep_alive: '10m',
    options: { temperature: 0, num_ctx: cfg.numCtx },
  });

  // 4. Check the answer: shape via Zod, citations against the real sources
  return checkAnswer(RagAnswer.parse(JSON.parse(res.message.content)), sources);
}

// Keeps only citations that really exist and requires at least one
export function checkAnswer(raw: RagAnswer, candidates: SourceRef[]): RagResult {
  const valid = new Set(candidates.map((s) => s.n));
  const cited = [...new Set([...raw.sources, ...citedInText(raw.answer)])].filter((n) => valid.has(n));
  const sources = candidates.filter((s) => cited.includes(s.n));

  if (raw.answered && sources.length === 0) {
    return {
      answered: false,
      answer: 'The model answered but cited no valid source, so the answer is not shown.',
      sources: [],
      candidates,
    };
  }
  return { answered: raw.answered, answer: raw.answer.trim(), sources, candidates };
}

// Finds references like [2] or [1, 3] in the answer text
export function citedInText(answer: string): number[] {
  const found: number[] = [];
  for (const m of answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    found.push(...m[1].split(',').map((x) => Number(x.trim())));
  }
  return found;
}
