// src/issue-tickets.ts
import { DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import type { TicketOrder } from './place-order.js';
import { processRecordWithSpan, withTraceContext } from './trace-context.js';

export interface Deps {
  saveTickets: (order: TicketOrder) => Promise<void>;
  publishIssued: (detail: object) => Promise<void>;
}

/** Processes a batch; failed messages go back to the queue individually. */
export function createHandler(deps: Deps) {
  return async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];

    for (const record of event.Records) {
      try {
        await processRecordWithSpan(record, async (span) => {
          const order = JSON.parse(record.body) as TicketOrder;
          span.setAttribute('ticketshop.order_id', order.orderId);
          await deps.saveTickets(order);
          // Inside the span: the event carries the context of this process span
          await deps.publishIssued(withTraceContext({ orderId: order.orderId, email: order.email }));
        });
      } catch {
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }
    return { batchItemFailures };
  };
}

const dynamo = new DynamoDBClient({});
const events = new EventBridgeClient({});

export const handler = createHandler({
  saveTickets: async (order) => {
    await dynamo.send(
      new PutItemCommand({
        TableName: process.env.TICKETS_TABLE,
        Item: {
          orderId: { S: order.orderId },
          eventId: { S: order.eventId },
          quantity: { N: String(order.quantity) },
        },
        ConditionExpression: 'attribute_not_exists(orderId)',
      }),
    );
  },
  publishIssued: async (detail) => {
    const result = await events.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: process.env.TICKET_BUS_NAME,
            Source: 'ticketshop.tickets',
            DetailType: 'TicketsIssued',
            Detail: JSON.stringify(detail),
          },
        ],
      }),
    );
    if (result.FailedEntryCount) {
      throw new Error('PutEvents failed');
    }
  },
});
