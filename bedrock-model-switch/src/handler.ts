// src/handler.ts
import { getParameter } from '@aws-lambda-powertools/parameters/ssm';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { parseModelConfig, pickModel, type ModelConfig } from './model-config.js';

const bedrock = new BedrockRuntimeClient({});

// Name with label, e.g. "/bookshop/ai/model:live"
const PARAMETER = `${process.env.MODEL_PARAM_NAME}:${process.env.MODEL_PARAM_LABEL}`;
const FALLBACK: ModelConfig = {
  stable: process.env.FALLBACK_MODEL_ID ?? '',
  candidatePercent: 0,
};

let lastGood: ModelConfig | undefined;

async function loadConfig(): Promise<{ config: ModelConfig; source: string }> {
  try {
    // Powertools keeps the value in the execution environment's memory for 60 seconds
    const raw = await getParameter(PARAMETER, { maxAge: 60, transform: 'json' });
    lastGood = parseModelConfig(raw);
    return { config: lastGood, source: 'parameter' };
  } catch (error) {
    console.warn(JSON.stringify({ msg: 'Model configuration not usable', error: String(error) }));
    if (lastGood) return { config: lastGood, source: 'last-good-value' };
    return { config: FALLBACK, source: 'fallback' };
  }
}

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const body = JSON.parse(event.body ?? '{}') as { question?: string; customerId?: string };
  if (!body.question) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Field "question" is missing' }) };
  }

  const { config, source } = await loadConfig();
  // The same customer always lands on the same model
  const routingKey = body.customerId ?? event.requestContext.requestId;
  const { variant, modelId } = pickModel(config, routingKey);

  const started = Date.now();
  let answer: string;
  let usage: { inputTokens?: number; outputTokens?: number } | undefined;
  try {
    const result = await bedrock.send(
      new ConverseCommand({
        modelId,
        system: [{ text: 'You are a bookseller in a small bookshop. Recommend at most three books and briefly explain why.' }],
        messages: [{ role: 'user', content: [{ text: body.question }] }],
        inferenceConfig: { maxTokens: 600, temperature: 0.5 },
      }),
    );
    answer = result.output?.message?.content?.[0]?.text ?? '';
    usage = result.usage;
  } catch (error) {
    // Log errors with the variant so you can compare error rates per model
    console.error(
      JSON.stringify({ msg: 'book-tip-error', variant, modelId, source, error: (error as Error).name }),
    );
    return { statusCode: 502, body: JSON.stringify({ error: 'Model not reachable' }) };
  }

  // One log line per request: the basis for the comparison in Logs Insights
  console.log(
    JSON.stringify({
      msg: 'book-tip',
      variant,
      modelId,
      source,
      latencyMs: Date.now() - started,
      inputTokens: usage?.inputTokens,
      outputTokens: usage?.outputTokens,
    }),
  );

  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json', 'x-model-variant': variant },
    body: JSON.stringify({ answer }),
  };
};
