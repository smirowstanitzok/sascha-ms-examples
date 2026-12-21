// src/batch-get.ts
import {
  BatchGetCommand,
  type DynamoDBDocumentClient,
} from "@aws-sdk/lib-dynamodb";

export type Key = Record<string, string | number>;

export interface BatchGetOptions {
  /** Attributes DynamoDB should return. Always include the key! */
  projection?: string;
  /** Placeholders for reserved words, e.g. { "#status": "status" } */
  names?: Record<string, string>;
  /** Strongly consistent reads (cost twice as many read units) */
  consistentRead?: boolean;
  /** Attempts per chunk of 100 keys, including the first call */
  maxAttempts?: number;
  /** Base delay for the exponential backoff in milliseconds */
  baseDelayMs?: number;
  /** Upper limit for a single delay in milliseconds */
  maxDelayMs?: number;
  /** How many chunks may run at the same time */
  concurrency?: number;
  /** Replaceable for tests */
  sleep?: (ms: number) => Promise<void>;
}

export interface BatchGetResult<T> {
  items: T[];
  /** Keys that were still not read after all attempts */
  unprocessedKeys: Key[];
}

const MAX_KEYS_PER_CALL = 100;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Unique string for a key, independent of the attribute order */
export function keyId(key: Key): string {
  return JSON.stringify(
    Object.keys(key)
      .sort()
      .map((name) => [name, key[name]]),
  );
}

export function uniqueKeys(keys: Key[]): Key[] {
  const seen = new Map<string, Key>();
  for (const key of keys) seen.set(keyId(key), key);
  return [...seen.values()];
}

export function chunk<T>(list: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
}

/** Full jitter: random delay between 0 and the exponentially growing cap */
export function backoffDelay(attempt: number, baseMs: number, maxMs: number): number {
  const cap = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.floor(Math.random() * cap);
}

async function getChunk<T>(
  client: DynamoDBDocumentClient,
  tableName: string,
  keys: Key[],
  opts: Required<Omit<BatchGetOptions, "projection" | "names">> &
    Pick<BatchGetOptions, "projection" | "names">,
): Promise<BatchGetResult<T>> {
  const items: T[] = [];
  let pending = keys;

  for (let attempt = 0; attempt < opts.maxAttempts && pending.length > 0; attempt++) {
    if (attempt > 0) {
      await opts.sleep(backoffDelay(attempt, opts.baseDelayMs, opts.maxDelayMs));
    }

    const response = await client.send(
      new BatchGetCommand({
        RequestItems: {
          [tableName]: {
            Keys: pending,
            ProjectionExpression: opts.projection,
            ExpressionAttributeNames: opts.names,
            ConsistentRead: opts.consistentRead,
          },
        },
      }),
    );

    items.push(...((response.Responses?.[tableName] ?? []) as T[]));
    pending = (response.UnprocessedKeys?.[tableName]?.Keys ?? []) as Key[];
  }

  return { items, unprocessedKeys: pending };
}

/**
 * Reads any number of items via BatchGetItem:
 * removes duplicate keys, splits into chunks of 100 and
 * retries UnprocessedKeys with backoff and jitter.
 */
export async function batchGetAll<T>(
  client: DynamoDBDocumentClient,
  tableName: string,
  keys: Key[],
  options: BatchGetOptions = {},
): Promise<BatchGetResult<T>> {
  const opts = {
    consistentRead: false,
    maxAttempts: 6,
    baseDelayMs: 50,
    maxDelayMs: 2_000,
    concurrency: 3,
    sleep: defaultSleep,
    ...options,
  };

  const chunks = chunk(uniqueKeys(keys), MAX_KEYS_PER_CALL);
  const result: BatchGetResult<T> = { items: [], unprocessedKeys: [] };

  // Process chunks in groups so they don't all hit the table at once
  for (const group of chunk(chunks, opts.concurrency)) {
    const partials = await Promise.all(
      group.map((keysOfChunk) => getChunk<T>(client, tableName, keysOfChunk, opts)),
    );
    for (const partial of partials) {
      result.items.push(...partial.items);
      result.unprocessedKeys.push(...partial.unprocessedKeys);
    }
  }

  return result;
}
