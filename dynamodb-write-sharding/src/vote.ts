// src/vote.ts
// POST /contests/{contestId}/votes  body: { "bandId": "...", "voterId": "..." }
import { DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { counterKey, randomShard } from './sharding.js';

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME ?? 'bandvoting';
const WRITE_SHARDS = Number(process.env.WRITE_SHARDS ?? '20');
const ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const THIRTY_DAYS = 30 * 24 * 60 * 60;

const json = (statusCode: number, body: unknown, headers: Record<string, string> = {}) => ({
  statusCode,
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const contestId = event.pathParameters?.contestId ?? '';
  let input: { bandId?: unknown; voterId?: unknown };
  try {
    input = JSON.parse(event.body ?? '{}');
  } catch {
    return json(400, { message: 'body is not valid JSON' });
  }
  const { bandId, voterId } = input;
  if (![contestId, bandId, voterId].every((v) => typeof v === 'string' && ID_PATTERN.test(v))) {
    return json(400, { message: 'contestId, bandId and voterId must match [a-z0-9-]{1,40}' });
  }

  const shard = randomShard(WRITE_SHARDS);
  const now = Math.floor(Date.now() / 1000);

  try {
    await doc.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            // 1) one vote per voter and contest – high-cardinality key, no sharding needed
            Put: {
              TableName: TABLE_NAME,
              Item: {
                pk: `VOTER#${contestId}#${voterId}`,
                sk: 'VOTE',
                bandId,
                votedAt: now,
                expiresAt: now + THIRTY_DAYS,
              },
              ConditionExpression: 'attribute_not_exists(pk)',
            },
          },
          {
            // 2) increment the counter on a random shard
            Update: {
              TableName: TABLE_NAME,
              Key: { pk: counterKey(contestId, bandId as string, shard), sk: 'COUNTER' },
              UpdateExpression: 'ADD votes :one',
              ExpressionAttributeValues: { ':one': 1 },
            },
          },
        ],
      }),
    );
    return json(201, { contestId, bandId, shard });
  } catch (err) {
    if (err instanceof TransactionCanceledException) {
      const codes = (err.CancellationReasons ?? []).map((r) => r.Code ?? 'None');
      if (codes[0] === 'ConditionalCheckFailed') {
        return json(409, { message: 'this voter has already voted' });
      }
      if (codes.includes('ThrottlingError')) {
        console.warn(JSON.stringify({ level: 'warn', msg: 'vote throttled', shard, codes }));
        return json(503, { message: 'too many votes right now, please retry' }, { 'retry-after': '1' });
      }
    }
    const name = (err as { name?: string }).name ?? '';
    if (name === 'ThrottlingException' || name === 'ProvisionedThroughputExceededException') {
      // DynamoDB now names the exact cause, e.g. TableWriteKeyRangeThroughputExceeded
      const reasons = (err as { ThrottlingReasons?: unknown }).ThrottlingReasons;
      console.warn(JSON.stringify({ level: 'warn', msg: 'vote throttled', shard, name, reasons }));
      return json(503, { message: 'too many votes right now, please retry' }, { 'retry-after': '1' });
    }
    throw err;
  }
};
