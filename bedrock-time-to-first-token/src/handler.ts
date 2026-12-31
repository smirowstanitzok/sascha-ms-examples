// src/handler.ts
import { BedrockRuntimeClient, ConverseStreamCommand } from '@aws-sdk/client-bedrock-runtime';
import type { LambdaFunctionURLEvent } from 'aws-lambda';
import { measureStream } from './ttft.js';
import { emitTimings } from './metrics.js';

const client = new BedrockRuntimeClient({});
const MODEL_ID = process.env.MODEL_ID ?? '';

function readQuestion(event: LambdaFunctionURLEvent): string {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
    : (event.body ?? '');
  const parsed = JSON.parse(raw || '{}') as { question?: unknown };
  return typeof parsed.question === 'string' ? parsed.question.slice(0, 2000) : '';
}

export const handler = awslambda.streamifyResponse<LambdaFunctionURLEvent>(
  async (event, responseStream, context) => {
    // The clock starts here: cold start and network happen before this
    const startedAt = performance.now();
    const question = readQuestion(event);

    const out = awslambda.HttpResponseStream.from(responseStream, {
      statusCode: question ? 200 : 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
    if (!question) {
      out.end('Please send a question in the "question" field.');
      return;
    }

    try {
      const response = await client.send(
        new ConverseStreamCommand({
          modelId: MODEL_ID,
          system: [{ text: 'You are the reading helper of a city library. Answer briefly and kindly.' }],
          messages: [{ role: 'user', content: [{ text: question }] }],
          inferenceConfig: { maxTokens: 600 },
        }),
      );
      if (!response.stream) throw new Error('Bedrock did not return a stream');

      const chunks = measureStream(response.stream, startedAt, (timings) =>
        emitTimings(timings, MODEL_ID, context.awsRequestId),
      );
      for await (const chunk of chunks) {
        out.write(chunk);
      }
    } catch (error) {
      console.error(JSON.stringify({ msg: 'stream_failed', name: (error as Error).name }));
      out.write('\n[The answer was interrupted. Please try again later.]');
    } finally {
      out.end();
    }
  },
);
