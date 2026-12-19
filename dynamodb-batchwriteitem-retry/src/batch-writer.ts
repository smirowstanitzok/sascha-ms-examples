// src/batch-writer.ts
import {
  BatchWriteCommand,
  type BatchWriteCommandOutput,
} from '@aws-sdk/lib-dynamodb';

export type WriteRequest = NonNullable<
  BatchWriteCommandOutput['UnprocessedItems']
>[string][number];

// Only the one method we need – makes the client easy to fake in tests
export interface BatchWriteClient {
  send(command: BatchWriteCommand): Promise<BatchWriteCommandOutput>;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  // Lambda: () => context.getRemainingTimeInMillis()
  remainingTimeMs?: () => number;
  // keep this much time for the rest of the handler
  reserveMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface WriteResult {
  written: number;
  unprocessed: WriteRequest[];
  attempts: number;
}

export const MAX_BATCH_SIZE = 25;

const THROTTLING_ERRORS = new Set([
  'ProvisionedThroughputExceededException',
  'ThrottlingException',
  'RequestLimitExceeded',
]);

export function isThrottling(error: unknown): boolean {
  return error instanceof Error && THROTTLING_ERRORS.has(error.name);
}

// Full jitter: random wait between 0 and the exponential upper bound
export function backoffDelay(
  retry: number,
  baseDelayMs: number,
  maxDelayMs: number,
  random: () => number,
): number {
  const upperBound = Math.min(maxDelayMs, baseDelayMs * 2 ** (retry - 1));
  return Math.floor(random() * upperBound);
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function batchWriteWithRetry(
  client: BatchWriteClient,
  tableName: string,
  requests: WriteRequest[],
  options: RetryOptions = {},
): Promise<WriteResult> {
  if (requests.length > MAX_BATCH_SIZE) {
    throw new Error(`At most ${MAX_BATCH_SIZE} requests per batch, got ${requests.length}`);
  }
  const {
    maxAttempts = 8,
    baseDelayMs = 50,
    maxDelayMs = 2_000,
    remainingTimeMs = () => Number.POSITIVE_INFINITY,
    reserveMs = 1_000,
    sleep = defaultSleep,
    random = Math.random,
  } = options;

  let pending = requests;
  let written = 0;
  let attempts = 0;

  while (pending.length > 0 && attempts < maxAttempts) {
    if (attempts > 0) {
      const delay = backoffDelay(attempts, baseDelayMs, maxDelayMs, random);
      // Not enough time left? Stop and report the rest as unprocessed.
      if (remainingTimeMs() - delay < reserveMs) break;
      await sleep(delay);
    }
    attempts++;

    try {
      const output = await client.send(
        new BatchWriteCommand({ RequestItems: { [tableName]: pending } }),
      );
      const rest = output.UnprocessedItems?.[tableName] ?? [];
      written += pending.length - rest.length;
      pending = rest;
    } catch (error) {
      // Whole batch throttled: same requests again after the backoff.
      // Everything else (e.g. ValidationException) will not get better by retrying.
      if (!isThrottling(error)) throw error;
    }
  }

  return { written, unprocessed: pending, attempts };
}
