// test/errors.test.ts
import { describe, expect, it } from 'vitest';
import { classifyError } from '../src/errors.js';

describe('classifyError', () => {
  it('detects throttling by name and by status 429', () => {
    expect(classifyError({ name: 'ThrottlingException' })).toBe('throttling');
    expect(classifyError({ name: 'X', $metadata: { httpStatusCode: 429 } })).toBe('throttling');
  });

  it('treats 5xx and timeouts as transient', () => {
    expect(classifyError({ name: 'ServiceUnavailableException' })).toBe('transient');
    expect(classifyError({ name: 'X', $metadata: { httpStatusCode: 503 } })).toBe('transient');
    expect(classifyError({ name: 'TimeoutError' })).toBe('transient');
  });

  it('does not retry validation errors', () => {
    expect(classifyError({ name: 'ValidationException', $metadata: { httpStatusCode: 400 } })).toBe('fatal');
    expect(classifyError({ name: 'AccessDeniedException' })).toBe('fatal');
  });
});
