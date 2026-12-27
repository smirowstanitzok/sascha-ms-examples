// src/trace-context.ts
import {
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  context,
  isSpanContextValid,
  propagation,
  trace,
  type Context,
  type Link,
  type Span,
  type TextMapGetter,
} from '@opentelemetry/api';
import type { SQSRecord } from 'aws-lambda';

const tracer = trace.getTracer('ticketshop');

// SQS allows 10 message attributes. traceparent, tracestate and the X-Ray header
// need up to 3 of them, so business attributes get at most 7.
export const MAX_SQS_MESSAGE_ATTRIBUTES = 10;
export const RESERVED_FOR_TRACING = 3;

type LambdaMessageAttributes = SQSRecord['messageAttributes'];

// Lambda delivers message attributes as { stringValue, dataType }.
// The getter looks up keys case-insensitively (traceparent, x-amzn-trace-id).
const lambdaAttributeGetter: TextMapGetter<LambdaMessageAttributes> = {
  keys: (carrier) => Object.keys(carrier ?? {}),
  get: (carrier, key) => {
    const match = Object.keys(carrier ?? {}).find((k) => k.toLowerCase() === key.toLowerCase());
    return match ? carrier[match]?.stringValue : undefined;
  },
};

/**
 * Reads the producer's trace context from an SQS record.
 * 1. Message attributes (W3C traceparent, set by the aws-sdk instrumentation)
 * 2. Fallback: the AWSTraceHeader system attribute (X-Ray format)
 */
export function extractProducerContext(record: SQSRecord): Context {
  const fromAttributes = propagation.extract(ROOT_CONTEXT, record.messageAttributes, lambdaAttributeGetter);
  const spanContext = trace.getSpanContext(fromAttributes);
  if (spanContext && isSpanContextValid(spanContext)) {
    return fromAttributes;
  }
  const xrayHeader = record.attributes.AWSTraceHeader;
  if (xrayHeader) {
    return propagation.extract(ROOT_CONTEXT, { 'x-amzn-trace-id': xrayHeader });
  }
  return ROOT_CONTEXT;
}

/** Builds a span link to the producer, or nothing if the message carries no context. */
export function producerLink(record: SQSRecord): Link[] {
  const spanContext = trace.getSpanContext(extractProducerContext(record));
  if (!spanContext || !isSpanContextValid(spanContext)) {
    return [];
  }
  return [{ context: spanContext, attributes: { 'messaging.message.id': record.messageId } }];
}

/** Extracts the queue name from the record's event source ARN. */
export function queueNameOf(record: SQSRecord): string {
  return record.eventSourceARN.split(':').pop() ?? 'unknown';
}

/**
 * Processes one SQS record in its own CONSUMER span.
 * The span stays a child of the Lambda invocation and links to the producer.
 */
export async function processRecordWithSpan<T>(record: SQSRecord, fn: (span: Span) => Promise<T>): Promise<T> {
  const queueName = queueNameOf(record);
  return tracer.startActiveSpan(
    `process ${queueName}`,
    {
      kind: SpanKind.CONSUMER,
      links: producerLink(record),
      attributes: {
        'messaging.system': 'aws_sqs',
        'messaging.operation.name': 'process',
        'messaging.operation.type': 'process',
        'messaging.destination.name': queueName,
        'messaging.message.id': record.messageId,
      },
    },
    async (span) => {
      try {
        return await fn(span);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        span.recordException(error);
        span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
        throw err;
      } finally {
        span.end();
      }
    },
  );
}

/** Fails early instead of losing the trace context because of the attribute limit. */
export function checkAttributeBudget(attributes: Record<string, unknown> = {}): void {
  const allowed = MAX_SQS_MESSAGE_ATTRIBUTES - RESERVED_FOR_TRACING;
  const count = Object.keys(attributes).length;
  if (count > allowed) {
    throw new Error(`Too many message attributes: ${count} (max. ${allowed}, the rest is reserved for tracing)`);
  }
}

export interface WithTraceContext {
  traceContext?: Record<string, string>;
}

/** EventBridge: writes the active trace context into the event detail. */
export function withTraceContext<T extends object>(detail: T): T & WithTraceContext {
  const carrier: Record<string, string> = {};
  propagation.inject(context.active(), carrier);
  return { ...detail, traceContext: carrier };
}

/** EventBridge: builds a span link from the traceContext in the event detail. */
export function linkFromDetail(detail: WithTraceContext): Link[] {
  const extracted = propagation.extract(ROOT_CONTEXT, detail.traceContext ?? {});
  const spanContext = trace.getSpanContext(extracted);
  return spanContext && isSpanContextValid(spanContext) ? [{ context: spanContext }] : [];
}
