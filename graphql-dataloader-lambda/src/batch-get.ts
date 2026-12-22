// src/batch-get.ts
import { BatchGetCommand, type DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

export type DocClient = Pick<DynamoDBDocumentClient, "send">;

const MAX_KEYS_PER_CALL = 100; // hard limit of BatchGetItem
const MAX_ATTEMPTS = 5;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Loads items by their partition key with BatchGetItem.
 * Splits into chunks of 100, retries UnprocessedKeys with exponential backoff
 * and returns a Map from key value to item (missing items are simply absent).
 */
export async function batchGetByKey<T extends Record<string, unknown>>(
  client: DocClient,
  tableName: string,
  keyName: string,
  keys: readonly string[],
): Promise<Map<string, T>> {
  const found = new Map<string, T>();
  const unique = [...new Set(keys)];

  for (let i = 0; i < unique.length; i += MAX_KEYS_PER_CALL) {
    let pending: Record<string, unknown>[] = unique
      .slice(i, i + MAX_KEYS_PER_CALL)
      .map((value) => ({ [keyName]: value }));

    for (let attempt = 1; pending.length > 0; attempt++) {
      if (attempt > MAX_ATTEMPTS) {
        throw new Error(`BatchGetItem: ${pending.length} keys still unprocessed in ${tableName}`);
      }
      if (attempt > 1) {
        // exponential backoff with jitter: ~50, 100, 200, 400 ms
        await sleep(Math.random() * 50 * 2 ** (attempt - 1));
      }

      const result = await client.send(
        new BatchGetCommand({ RequestItems: { [tableName]: { Keys: pending } } }),
      );

      for (const item of result.Responses?.[tableName] ?? []) {
        found.set(String(item[keyName]), item as T);
      }
      pending = (result.UnprocessedKeys?.[tableName]?.Keys ?? []) as Record<string, unknown>[];
    }
  }

  return found;
}
