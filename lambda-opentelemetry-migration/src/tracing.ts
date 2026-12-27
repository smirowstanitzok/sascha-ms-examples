// src/tracing.ts
import { trace, SpanStatusCode, type Attributes, type Span } from '@opentelemetry/api';

// The ADOT layer registers the TracerProvider before your handler loads.
// Locally and in tests there is none, and the API simply hands out no-op spans.
const tracer = trace.getTracer('library-loans');

/**
 * Runs fn inside its own span. Errors are recorded on the span and re-thrown.
 * Replaces the X-Ray pattern addNewSubsegment / addError / close.
 */
export async function withSpan<T>(
  name: string,
  fn: (span: Span) => Promise<T>,
  attributes: Attributes = {},
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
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
  });
}

/**
 * X-Ray turns span attributes into metadata by default.
 * Keys listed here become searchable annotations instead.
 * Use letters, digits and underscores only, as X-Ray expects for annotation keys.
 */
export function markAsAnnotations(span: Span, keys: string[]): void {
  span.setAttribute('aws.xray.annotations', keys);
}
