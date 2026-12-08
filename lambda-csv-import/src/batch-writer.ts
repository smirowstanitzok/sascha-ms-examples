// src/batch-writer.ts
import { DynamoDBDocumentClient, BatchWriteCommand } from '@aws-sdk/lib-dynamodb';

export type MediaItem = {
  isbn: string;
  title: string;
  author: string;
  year: number;
  copies: number;
};

export interface BatchWriter {
  write(items: MediaItem[]): Promise<void>;
}

const MAX_BATCH = 25;
const MAX_ATTEMPTS = 6;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Writes up to 25 items with BatchWriteItem and retries
// unprocessed items with exponential backoff and jitter.
export function createDynamoWriter(
  client: Pick<DynamoDBDocumentClient, 'send'>,
  tableName: string,
): BatchWriter {
  return {
    async write(items) {
      if (items.length > MAX_BATCH) {
        throw new Error(`At most ${MAX_BATCH} items per batch, got: ${items.length}`);
      }
      let pending = items.map((item) => ({ PutRequest: { Item: item } }));

      for (let attempt = 1; pending.length > 0; attempt++) {
        if (attempt > MAX_ATTEMPTS) {
          throw new Error(`${pending.length} items not written after ${MAX_ATTEMPTS} attempts`);
        }
        if (attempt > 1) {
          const cap = Math.min(5_000, 100 * 2 ** (attempt - 1));
          await sleep(Math.random() * cap);
        }
        const response = await client.send(
          new BatchWriteCommand({ RequestItems: { [tableName]: pending } }),
        );
        pending = (response.UnprocessedItems?.[tableName] ?? []) as typeof pending;
      }
    },
  };
}
