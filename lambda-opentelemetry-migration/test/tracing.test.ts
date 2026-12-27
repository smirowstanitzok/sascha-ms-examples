// test/tracing.test.ts
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { SpanStatusCode } from '@opentelemetry/api';
import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { markAsAnnotations, withSpan } from '../src/tracing.js';
import { BadRequestError, parseRequest } from '../src/borrow-book.js';

const exporter = new InMemorySpanExporter();

beforeAll(() => {
  // In Lambda the layer does this; in the test we register our own provider
  const provider = new NodeTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
  provider.register();
});

afterEach(() => exporter.reset());

describe('withSpan', () => {
  it('creates a span with attributes and annotation keys', async () => {
    const result = await withSpan(
      'borrow-book',
      async (span) => {
        markAsAnnotations(span, ['book_id']);
        return 'ok';
      },
      { book_id: 'book-42', member_id: 'member-7' },
    );

    expect(result).toBe('ok');
    const [span] = exporter.getFinishedSpans();
    expect(span.name).toBe('borrow-book');
    expect(span.attributes).toMatchObject({
      book_id: 'book-42',
      member_id: 'member-7',
      'aws.xray.annotations': ['book_id'],
    });
  });

  it('nests child spans under the active span', async () => {
    await withSpan('borrow-book', () => withSpan('check-member', async () => 'active'));

    const spans = exporter.getFinishedSpans();
    const parent = spans.find((s) => s.name === 'borrow-book')!;
    const child = spans.find((s) => s.name === 'check-member')!;
    expect(child.parentSpanContext?.spanId).toBe(parent.spanContext().spanId);
  });

  it('records errors and marks the span as failed', async () => {
    await expect(
      withSpan('check-member', async () => {
        throw new Error('Member API answered with 503');
      }),
    ).rejects.toThrow('503');

    const [span] = exporter.getFinishedSpans();
    expect(span.status.code).toBe(SpanStatusCode.ERROR);
    expect(span.events.some((e) => e.name === 'exception')).toBe(true);
  });
});

describe('parseRequest', () => {
  it('accepts a valid request', () => {
    expect(parseRequest('{"memberId":"m-1","bookId":"b-1"}')).toEqual({ memberId: 'm-1', bookId: 'b-1' });
  });

  it('rejects a missing bookId', () => {
    expect(() => parseRequest('{"memberId":"m-1"}')).toThrow(BadRequestError);
  });
});
