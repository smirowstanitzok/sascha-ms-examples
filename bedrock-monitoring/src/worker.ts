// src/worker.ts
// Processes jobs from SQS, calls Bedrock and measures the tokens.
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import { TASKS, isTaskName } from './tasks.js';
import { buildTokenMetric, logTokenMetric } from './metrics.js';

const client = new BedrockRuntimeClient({ maxAttempts: 3 });
const MODEL_ID = process.env.MODEL_ID ?? '';

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      const job = JSON.parse(record.body) as { task: unknown; text: string };
      if (!isTaskName(job.task)) {
        console.error('Unknown task, discarding message', job.task);
        continue;
      }
      const config = TASKS[job.task];

      const response = await client.send(
        new ConverseCommand({
          modelId: MODEL_ID,
          system: [{ text: config.system }],
          messages: [{ role: 'user', content: [{ text: job.text }] }],
          inferenceConfig: { maxTokens: config.maxTokens },
        }),
      );

      logTokenMetric(
        buildTokenMetric(
          job.task,
          {
            inputTokens: response.usage?.inputTokens ?? 0,
            outputTokens: response.usage?.outputTokens ?? 0,
          },
          config.maxTokens,
          response.stopReason,
        ),
      );
    } catch (error) {
      console.error('Job failed', record.messageId, error);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
};
