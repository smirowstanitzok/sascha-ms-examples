// src/handler.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Context, SQSBatchResponse, SQSEvent } from 'aws-lambda';
import {
  batchWriteWithRetry,
  MAX_BATCH_SIZE,
  type BatchWriteClient,
} from './batch-writer.ts';
import { chunk, groupByOrderId, parseOrder, type Order } from './orders.ts';

const defaultClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export function createHandler(client: BatchWriteClient, tableName: string) {
  return async (event: SQSEvent, context: Context): Promise<SQSBatchResponse> => {
    const failed = new Set<string>();
    const valid: { messageId: string; order: Order }[] = [];

    for (const record of event.Records) {
      const order = parseOrder(record.body);
      if (order) {
        valid.push({ messageId: record.messageId, order });
      } else {
        // Will be retried and end up in the dead-letter queue after maxReceiveCount
        console.error(JSON.stringify({ msg: 'invalid order message', messageId: record.messageId }));
        failed.add(record.messageId);
      }
    }

    const groups = groupByOrderId(valid);
    let written = 0;

    for (const part of chunk(groups, MAX_BATCH_SIZE)) {
      const byOrderId = new Map(part.map((g) => [g.order.orderId, g]));
      const requests = part.map((g) => ({
        PutRequest: { Item: { ...g.order } },
      }));

      try {
        const result = await batchWriteWithRetry(client, tableName, requests, {
          remainingTimeMs: () => context.getRemainingTimeInMillis(),
        });
        written += result.written;
        for (const request of result.unprocessed) {
          const orderId = String(request.PutRequest?.Item?.orderId);
          for (const id of byOrderId.get(orderId)?.messageIds ?? []) failed.add(id);
        }
        if (result.unprocessed.length > 0) {
          console.warn(JSON.stringify({
            msg: 'items still unprocessed',
            count: result.unprocessed.length,
            attempts: result.attempts,
          }));
        }
      } catch (error) {
        console.error(JSON.stringify({
          msg: 'batch write failed',
          error: error instanceof Error ? error.name : String(error),
        }));
        for (const g of part) for (const id of g.messageIds) failed.add(id);
      }
    }

    console.log(JSON.stringify({
      msg: 'import done',
      messages: event.Records.length,
      written,
      failedMessages: failed.size,
    }));
    return { batchItemFailures: [...failed].map((itemIdentifier) => ({ itemIdentifier })) };
  };
}

export const handler = createHandler(
  defaultClient,
  process.env.ORDERS_TABLE ?? 'orders',
);
