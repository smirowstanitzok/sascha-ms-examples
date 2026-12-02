// src/recommend.ts
// Book recommendations for a fictional bookstore. The model depends on the current AI mode.
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { chooseModel, type BudgetState } from './mode';
import { loadState } from './state-store';

const bedrock = new BedrockRuntimeClient({});
const PARAMETER_NAME = process.env.AI_MODE_PARAMETER ?? '';
const MODELS = {
  large: process.env.MODEL_LARGE ?? '',
  small: process.env.MODEL_SMALL ?? '',
};
const CACHE_MS = 60_000;

let cache: { state: BudgetState; loadedAt: number } | undefined;

// Do not read the parameter on every call: a 60-second cache is enough,
// because AWS Budgets has a delay of a few minutes anyway.
async function currentState(): Promise<BudgetState> {
  if (cache && Date.now() - cache.loadedAt < CACHE_MS) return cache.state;
  const state = await loadState(PARAMETER_NAME);
  cache = { state, loadedAt: Date.now() };
  return state;
}

const FALLBACK = [
  'Our bestsellers of the week are right by the entrance.',
  'Feel free to ask at the checkout for a personal recommendation.',
];

function reply(status: number, body: unknown): APIGatewayProxyResultV2 {
  return { statusCode: status, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let input: { request?: unknown };
  try {
    input = JSON.parse(event.body ?? '{}') as { request?: unknown };
  } catch {
    return reply(400, { error: 'The body must be valid JSON.' });
  }
  if (typeof input.request !== 'string' || input.request.trim().length === 0 || input.request.length > 500) {
    return reply(400, { error: 'Please send a "request" field with 1 to 500 characters.' });
  }

  const state = await currentState();
  const choice = chooseModel(state.mode, MODELS);
  if (!choice) {
    return reply(200, { mode: state.mode, source: 'fallback', recommendations: FALLBACK });
  }

  const result = await bedrock.send(
    new ConverseCommand({
      modelId: choice.modelId,
      system: [{ text: 'You are a bookseller. Recommend three books with one sentence of reasoning each.' }],
      messages: [{ role: 'user', content: [{ text: input.request }] }],
      inferenceConfig: { maxTokens: choice.maxTokens, temperature: 0.5 },
    }),
  );

  const text = result.output?.message?.content?.map((part) => part.text ?? '').join('') ?? '';
  return reply(200, {
    mode: state.mode,
    source: choice.modelId,
    recommendations: [text],
    tokens: result.usage,
  });
}
