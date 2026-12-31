// src/on-stock-change.ts
// Accepts stock changes from the till and decides whether and when the export is rebuilt.
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { EventBridgeEvent } from 'aws-lambda';
import { DynamoThrottleStore } from './dynamo-throttle-store.js';
import type { ExportMessage } from './rebuild-export.js';
import { onChange } from './throttle.js';

interface StockChanged {
  branchId: string;
  productId: string;
  quantity: number;
}

const ddb = new DynamoDBClient({});
const sqs = new SQSClient({});
const store = new DynamoThrottleStore(ddb, process.env.THROTTLE_TABLE!);
const windowMs = Number(process.env.WINDOW_SECONDS ?? '60') * 1000;

export const handler = async (event: EventBridgeEvent<'StockChanged', StockChanged>) => {
  const { branchId, productId, quantity } = event.detail;

  // 1. The change itself is always stored.
  await ddb.send(
    new PutItemCommand({
      TableName: process.env.STOCK_TABLE,
      Item: { branchId: { S: branchId }, productId: { S: productId }, quantity: { N: String(quantity) } },
    }),
  );

  // 2. Only the follow-up work is throttled.
  const key = `export#${branchId}`;
  const decision = await onChange(store, key, Date.now(), windowMs, event.id);
  console.log(JSON.stringify({ key, decision: decision.kind }));
  if (decision.kind === 'skip') return;

  const message: ExportMessage =
    decision.kind === 'schedule' ? { branchId, dueAt: decision.dueAt } : { branchId };
  await sqs.send(
    new SendMessageCommand({
      QueueUrl: process.env.EXPORT_QUEUE_URL,
      MessageBody: JSON.stringify(message),
      DelaySeconds: decision.kind === 'schedule' ? decision.delaySeconds : 0,
    }),
  );
};
