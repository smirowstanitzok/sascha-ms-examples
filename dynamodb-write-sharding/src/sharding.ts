// src/sharding.ts
// Pure helper functions for write sharding – no AWS calls, easy to test.

/** Write units a single partition can absorb per second (DynamoDB limit). */
export const PARTITION_WCU_LIMIT = 1000;

/**
 * How many shards does a hot counter need?
 * wcuPerWrite: 1 for a plain UpdateItem, 2 inside a transaction.
 * headroom: share of the partition limit you want to use (0.5 = 50 %).
 */
export function shardCountFor(
  peakWritesPerSecond: number,
  wcuPerWrite = 1,
  headroom = 0.5,
): number {
  if (!(peakWritesPerSecond > 0)) return 1;
  const writesPerShard = (PARTITION_WCU_LIMIT * headroom) / wcuPerWrite;
  return Math.max(1, Math.ceil(peakWritesPerSecond / writesPerShard));
}

/** Random suffix: spreads writes evenly, reads must ask every shard. */
export function randomShard(shardCount: number, random: () => number = Math.random): number {
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new Error(`invalid shard count: ${shardCount}`);
  }
  return Math.min(shardCount - 1, Math.floor(random() * shardCount));
}

/** Calculated suffix: the same value always lands on the same shard (FNV-1a). */
export function calculatedShard(value: string, shardCount: number): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(value)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % shardCount;
}

export function counterKey(contestId: string, bandId: string, shard: number): string {
  return `VOTES#${contestId}#${bandId}#${shard}`;
}

/** All counter keys a reader has to fetch – one per shard. */
export function allCounterKeys(contestId: string, bandId: string, readShards: number) {
  return Array.from({ length: readShards }, (_, shard) => ({
    pk: counterKey(contestId, bandId, shard),
    sk: 'COUNTER',
  }));
}

export function sumVotes(items: ReadonlyArray<{ votes?: unknown }>): number {
  return items.reduce((total, item) => total + (typeof item.votes === 'number' ? item.votes : 0), 0);
}

export function chunk<T>(values: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < values.length; i += size) result.push(values.slice(i, i + size));
  return result;
}
