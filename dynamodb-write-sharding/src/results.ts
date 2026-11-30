// src/results.ts
// GET /contests/{contestId}/bands/{bandId}/votes
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchGetCommand, DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { allCounterKeys, chunk, sumVotes } from './sharding.js';

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME ?? 'bandvoting';
// Never lower than the highest WRITE_SHARDS value you have ever used!
const READ_SHARDS = Number(process.env.READ_SHARDS ?? '20');
const CACHE_MS = Number(process.env.CACHE_MS ?? '2000');
const ID_PATTERN = /^[a-z0-9-]{1,40}$/;

const cache = new Map<string, { total: number; at: number }>();

type Key = { pk: string; sk: string };
type Item = { votes?: unknown };

export async function readAllShards(contestId: string, bandId: string, maxRounds = 5): Promise<number> {
  let items: Item[] = [];
  for (const keys of chunk(allCounterKeys(contestId, bandId, READ_SHARDS), 100)) {
    let pending: Key[] = keys;
    for (let round = 0; pending.length > 0; round++) {
      if (round === maxRounds) throw new Error('BatchGet: keys still unprocessed');
      if (round > 0) await new Promise((r) => setTimeout(r, 50 * 2 ** round));
      const res = await doc.send(
        new BatchGetCommand({ RequestItems: { [TABLE_NAME]: { Keys: pending } } }),
      );
      items = items.concat((res.Responses?.[TABLE_NAME] ?? []) as Item[]);
      pending = (res.UnprocessedKeys?.[TABLE_NAME]?.Keys ?? []) as Key[];
    }
  }
  return sumVotes(items);
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const contestId = event.pathParameters?.contestId ?? '';
  const bandId = event.pathParameters?.bandId ?? '';
  if (!ID_PATTERN.test(contestId) || !ID_PATTERN.test(bandId)) {
    return { statusCode: 400, body: JSON.stringify({ message: 'invalid path' }) };
  }
  const cacheKey = `${contestId}#${bandId}`;
  const hit = cache.get(cacheKey);
  const now = Date.now();
  let total: number;
  if (hit && now - hit.at < CACHE_MS) {
    total = hit.total; // short in-memory cache per Lambda environment
  } else {
    total = await readAllShards(contestId, bandId);
    cache.set(cacheKey, { total, at: now });
  }
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json', 'cache-control': 'max-age=2' },
    body: JSON.stringify({ contestId, bandId, votes: total, shards: READ_SHARDS }),
  };
};
