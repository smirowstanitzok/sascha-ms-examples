// src/send-confirmation.ts
import { SpanKind, trace } from '@opentelemetry/api';
import type { EventBridgeEvent } from 'aws-lambda';
import { linkFromDetail, type WithTraceContext } from './trace-context.js';

const tracer = trace.getTracer('ticketshop');

type TicketsIssued = WithTraceContext & { orderId: string; email: string };

export const handler = async (event: EventBridgeEvent<'TicketsIssued', TicketsIssued>): Promise<void> => {
  await tracer.startActiveSpan(
    'process TicketsIssued',
    { kind: SpanKind.CONSUMER, links: linkFromDetail(event.detail), attributes: { 'ticketshop.order_id': event.detail.orderId } },
    async (span) => {
      try {
        // Placeholder for sending the email (e.g. with Amazon SES)
        console.log(JSON.stringify({ message: 'confirmation sent', orderId: event.detail.orderId }));
      } finally {
        span.end();
      }
    },
  );
};
