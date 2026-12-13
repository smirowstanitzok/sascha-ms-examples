// src/order-shipped.ts
// Runs only when an order has just switched to SHIPPED (thanks to the filter).
// Publishes the business event "OrderShipped" and marks the order.
import type { DynamoDBBatchResponse, DynamoDBRecord, DynamoDBStreamEvent } from 'aws-lambda';
import { DynamoDBClient, UpdateItemCommand, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { isTransitionTo } from './transition.ts';

const ddb = new DynamoDBClient({});
const events = new EventBridgeClient({});

const TABLE_NAME = process.env.TABLE_NAME ?? 'orders';
const BUS_NAME = process.env.BUS_NAME ?? 'default';
const TARGET = 'SHIPPED';

export async function handler(event: DynamoDBStreamEvent): Promise<DynamoDBBatchResponse> {
  const batchItemFailures: DynamoDBBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      await processRecord(record);
    } catch (error) {
      console.error(JSON.stringify({ msg: 'record failed', seq: record.dynamodb?.SequenceNumber, error: String(error) }));
      batchItemFailures.push({ itemIdentifier: record.dynamodb?.SequenceNumber ?? '' });
      // Streams are ordered: report the first failure and stop here
      break;
    }
  }
  return { batchItemFailures };
}

async function processRecord(record: DynamoDBRecord): Promise<void> {
  // Filter misconfigured? Then we skip instead of sending twice.
  if (!isTransitionTo(record, TARGET)) {
    console.warn(JSON.stringify({ msg: 'unexpected record, check the filter', eventName: record.eventName }));
    return;
  }

  const orderId = record.dynamodb?.Keys?.orderId?.S;
  if (!orderId) throw new Error('orderId missing in stream record');
  const email = record.dynamodb?.NewImage?.customerEmail?.S;

  const result = await events.send(new PutEventsCommand({
    Entries: [{
      EventBusName: BUS_NAME,
      Source: 'bookshop.orders',
      DetailType: 'OrderShipped',
      Detail: JSON.stringify({
        orderId,
        customerEmail: email,
        // Consumers deduplicate on this key (at-least-once delivery)
        idempotencyKey: `${orderId}#${TARGET}`,
      }),
    }],
  }));
  // PutEvents does not throw on partial failures, so check explicitly
  if (result.FailedEntryCount) {
    throw new Error(`PutEvents failed: ${result.Entries?.[0]?.ErrorCode}`);
  }

  // Write back to the same table: this MODIFY keeps status = SHIPPED,
  // so the filter drops it and the function does not trigger itself.
  try {
    await ddb.send(new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: { orderId: { S: orderId } },
      UpdateExpression: 'SET shippedEventAt = :now',
      ConditionExpression: 'attribute_not_exists(shippedEventAt)',
      ExpressionAttributeValues: { ':now': { S: new Date().toISOString() } },
    }));
  } catch (error) {
    if (!(error instanceof ConditionalCheckFailedException)) throw error;
  }
}
