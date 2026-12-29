// src/errors.ts
export type ErrorKind = 'throttling' | 'transient' | 'fatal';

const THROTTLING = new Set(['ThrottlingException', 'TooManyRequestsException']);
const TRANSIENT = new Set([
  'ServiceUnavailableException',
  'InternalServerException',
  'ModelNotReadyException',
  'ModelTimeoutException',
]);

// Maps an AWS SDK error to one of three classes.
export function classifyError(err: unknown): ErrorKind {
  const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
  const status = e?.$metadata?.httpStatusCode;
  if (THROTTLING.has(e?.name ?? '') || status === 429) return 'throttling';
  if (TRANSIENT.has(e?.name ?? '') || (status !== undefined && status >= 500)) return 'transient';
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return 'transient';
  return 'fatal';
}
