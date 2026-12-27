// src/place-order.ts
import { SQSClient, SendMessageCommand, type MessageAttributeValue } from '@aws-sdk/client-sqs';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { checkAttributeBudget } from './trace-context.js';

const sqs = new SQSClient({});

export interface TicketOrder {
  orderId: string;
  eventId: string;
  quantity: number;
  email: string;
}

export function parseOrder(body: string | undefined): TicketOrder {
  const data = JSON.parse(body ?? '{}') as Partial<TicketOrder>;
  if (!data.eventId || !data.email || !Number.isInteger(data.quantity) || (data.quantity ?? 0) < 1) {
    throw new Error('eventId, email and a quantity of at least 1 are required');
  }
  return { orderId: randomUUID(), eventId: data.eventId, quantity: data.quantity!, email: data.email };
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  let order: TicketOrder;
  try {
    order = parseOrder(event.body);
  } catch (err) {
    return { statusCode: 400, body: JSON.stringify({ message: (err as Error).message }) };
  }

  // Business attributes only. The aws-sdk instrumentation adds traceparent
  // (and the X-Ray header) by itself when SendMessage is called.
  const attributes: Record<string, MessageAttributeValue> = {
    eventId: { DataType: 'String', StringValue: order.eventId },
  };
  checkAttributeBudget(attributes);

  await sqs.send(
    new SendMessageCommand({
      QueueUrl: process.env.ORDERS_QUEUE_URL,
      MessageBody: JSON.stringify(order),
      MessageAttributes: attributes,
    }),
  );

  return { statusCode: 202, body: JSON.stringify({ orderId: order.orderId }) };
};
