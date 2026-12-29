// src/handler.ts
import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import { classifyError } from './errors.js';
import { writeBlurb, type BookInput } from './bedrock.js';

const sqs = new SQSClient({});

// Delay until a throttled message becomes visible again:
// at least 60 s (the TPM quota refills per minute) plus jitter against lockstep retries.
export function throttleDelaySeconds(receiveCount: number, random = Math.random): number {
  const base = 60 * Math.min(2 ** Math.max(receiveCount - 1, 0), 8);
  return Math.min(Math.round(base + random() * 60), 43_200);
}

async function delay(record: SQSRecord): Promise<void> {
  const queueUrl = process.env.QUEUE_URL;
  if (!queueUrl) return;
  const receiveCount = Number(record.attributes.ApproximateReceiveCount ?? '1');
  await sqs.send(
    new ChangeMessageVisibilityCommand({
      QueueUrl: queueUrl,
      ReceiptHandle: record.receiptHandle,
      VisibilityTimeout: throttleDelaySeconds(receiveCount),
    }),
  );
}

export type SaveBlurb = (bookId: string, blurb: string) => Promise<void>;

const logOnly: SaveBlurb = async (bookId, blurb) => {
  console.log(JSON.stringify({ bookId, blurb }));
};

export function createHandler(save: SaveBlurb = logOnly) {
  return async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const failures: { itemIdentifier: string }[] = [];
    let throttled = false;

    for (const record of event.Records) {
      // After the first throttle, stop sending requests to Bedrock.
      if (throttled) {
        failures.push({ itemIdentifier: record.messageId });
        await delay(record);
        continue;
      }

      try {
        const book = JSON.parse(record.body) as BookInput;
        const blurb = await writeBlurb(book);
        await save(book.bookId, blurb);
      } catch (err) {
        const kind = classifyError(err);
        if (kind === 'throttling') {
          throttled = true;
          failures.push({ itemIdentifier: record.messageId });
          await delay(record);
        } else if (kind === 'transient') {
          failures.push({ itemIdentifier: record.messageId });
        } else {
          // Broken input or missing permissions: retrying won't help,
          // the message ends up in the dead-letter queue after maxReceiveCount.
          console.error(JSON.stringify({ messageId: record.messageId, error: String(err) }));
          failures.push({ itemIdentifier: record.messageId });
        }
      }
    }

    return { batchItemFailures: failures };
  };
}

export const handler = createHandler();
