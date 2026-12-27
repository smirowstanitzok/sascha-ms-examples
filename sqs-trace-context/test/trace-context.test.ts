// test/trace-context.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SpanKind, SpanStatusCode, context, propagation, trace } from '@opentelemetry/api';
import { CompositePropagator, W3CTraceContextPropagator } from '@opentelemetry/core';
import { AWSXRayPropagator } from '@opentelemetry/propagator-aws-xray';
import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import type { SQSEvent, SQSRecord } from 'aws-lambda';
import { createHandler } from '../src/issue-tickets.js';
import { checkAttributeBudget, linkFromDetail, processRecordWithSpan, withTraceContext } from '../src/trace-context.js';

const exporter = new InMemorySpanExporter();
const tracer = trace.getTracer('test');

beforeAll(() => {
  // In Lambda the ADOT layer does this (default propagators: baggage, xray, tracecontext)
  const provider = new NodeTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
  provider.register({
    propagator: new CompositePropagator({ propagators: [new W3CTraceContextPropagator(), new AWSXRayPropagator()] }),
  });
});

afterEach(() => exporter.reset());

function record(overrides: Partial<SQSRecord> = {}): SQSRecord {
  return {
    messageId: 'msg-1',
    receiptHandle: 'handle',
    body: JSON.stringify({ orderId: 'order-1', eventId: 'concert-7', quantity: 2, email: 'fan@example.com' }),
    attributes: {
      ApproximateReceiveCount: '1',
      SentTimestamp: '0',
      SenderId: 'sender',
      ApproximateFirstReceiveTimestamp: '0',
    },
    messageAttributes: {},
    md5OfBody: '',
    eventSource: 'aws:sqs',
    eventSourceARN: 'arn:aws:sqs:eu-central-1:123456789012:ticket-orders',
    awsRegion: 'eu-central-1',
    ...overrides,
  };
}

/** Simulates the producer: injects the context like the aws-sdk instrumentation does. */
function sendInsideSpan(): { traceId: string; spanId: string; attributes: SQSRecord['messageAttributes'] } {
  return tracer.startActiveSpan('send ticket-orders', { kind: SpanKind.PRODUCER }, (span) => {
    const carrier: Record<string, string> = {};
    propagation.inject(context.active(), carrier);
    span.end();
    const attributes: SQSRecord['messageAttributes'] = {};
    for (const [key, value] of Object.entries(carrier)) {
      attributes[key] = { stringValue: value, dataType: 'String' };
    }
    return { ...span.spanContext(), attributes };
  });
}

describe('processRecordWithSpan', () => {
  it('links the consumer span to the producer via traceparent', async () => {
    const producer = sendInsideSpan();
    exporter.reset();

    await processRecordWithSpan(record({ messageAttributes: producer.attributes }), async () => 'ok');

    const [span] = exporter.getFinishedSpans();
    expect(span.name).toBe('process ticket-orders');
    expect(span.kind).toBe(SpanKind.CONSUMER);
    expect(span.links).toHaveLength(1);
    expect(span.links[0].context.traceId).toBe(producer.traceId);
    expect(span.links[0].context.spanId).toBe(producer.spanId);
    expect(span.attributes['messaging.destination.name']).toBe('ticket-orders');
  });

  it('stays a child of the active span (the Lambda invocation)', async () => {
    const producer = sendInsideSpan();
    exporter.reset();

    await tracer.startActiveSpan('invocation', async (invocation) => {
      await processRecordWithSpan(record({ messageAttributes: producer.attributes }), async () => 'ok');
      invocation.end();
    });

    const spans = exporter.getFinishedSpans();
    const invocation = spans.find((s) => s.name === 'invocation')!;
    const processSpan = spans.find((s) => s.name === 'process ticket-orders')!;
    expect(processSpan.parentSpanContext?.spanId).toBe(invocation.spanContext().spanId);
    expect(processSpan.spanContext().traceId).not.toBe(producer.traceId);
  });

  it('falls back to the AWSTraceHeader system attribute', async () => {
    const header = 'Root=1-5759e988-bd862e3fe1be46a994272793;Parent=53995c3f42cd8ad8;Sampled=1';
    const base = record();
    await processRecordWithSpan(record({ attributes: { ...base.attributes, AWSTraceHeader: header } }), async () => 'ok');

    const [span] = exporter.getFinishedSpans();
    expect(span.links[0].context.traceId).toBe('5759e988bd862e3fe1be46a994272793');
    expect(span.links[0].context.spanId).toBe('53995c3f42cd8ad8');
  });

  it('creates no link without trace context and marks errors', async () => {
    await expect(
      processRecordWithSpan(record(), async () => {
        throw new Error('Event sold out');
      }),
    ).rejects.toThrow('sold out');

    const [span] = exporter.getFinishedSpans();
    expect(span.links).toHaveLength(0);
    expect(span.status.code).toBe(SpanStatusCode.ERROR);
  });
});

describe('issue-tickets handler', () => {
  it('reports only the failed message and passes the context on to EventBridge', async () => {
    const published: object[] = [];
    const handler = createHandler({
      saveTickets: async (order) => {
        if (order.orderId === 'order-2') throw new Error('Conditional check failed');
      },
      publishIssued: async (detail) => {
        published.push(detail);
      },
    });
    const event: SQSEvent = {
      Records: [
        record(),
        record({ messageId: 'msg-2', body: JSON.stringify({ orderId: 'order-2', eventId: 'x', quantity: 1, email: 'a@example.com' }) }),
      ],
    };

    const result = await handler(event);

    expect(result.batchItemFailures).toEqual([{ itemIdentifier: 'msg-2' }]);
    expect(published).toHaveLength(1);
    const processSpan = exporter.getFinishedSpans().find((s) => s.attributes['messaging.message.id'] === 'msg-1')!;
    const [link] = linkFromDetail(published[0] as { traceContext?: Record<string, string> });
    expect(link.context.spanId).toBe(processSpan.spanContext().spanId);
  });
});

describe('EventBridge and attribute budget', () => {
  it('round-trips the context through the event detail', () => {
    const { detail, spanId } = tracer.startActiveSpan('publish', (span) => {
      const result = { detail: withTraceContext({ orderId: 'order-1' }), spanId: span.spanContext().spanId };
      span.end();
      return result;
    });
    expect(detail.traceContext?.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(linkFromDetail(detail)[0].context.spanId).toBe(spanId);
  });

  it('rejects more than 7 business attributes', () => {
    const eight = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`attr${i}`, {}]));
    expect(() => checkAttributeBudget(eight)).toThrow(/max. 7/);
    expect(() => checkAttributeBudget({ eventId: {} })).not.toThrow();
  });
});
