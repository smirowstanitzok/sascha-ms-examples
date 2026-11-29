// src/validate.ts
import { err, ok, type Result } from 'neverthrow';
import type { ValidationFailed } from './errors.ts';
import type { OrderRequest } from './types.ts';

export function parseOrderRequest(
  body: string | undefined,
): Result<OrderRequest, ValidationFailed> {
  let data: unknown;
  try {
    data = JSON.parse(body ?? '');
  } catch {
    return err({ kind: 'ValidationFailed', issues: ['Body is not valid JSON'] });
  }

  const input = (data ?? {}) as Record<string, unknown>;
  const issues: string[] = [];

  if (typeof input.isbn !== 'string' || !/^\d{13}$/.test(input.isbn)) {
    issues.push('isbn must consist of 13 digits');
  }
  if (!Number.isInteger(input.quantity) || (input.quantity as number) < 1) {
    issues.push('quantity must be an integer of at least 1');
  }
  if (input.couponCode !== undefined && typeof input.couponCode !== 'string') {
    issues.push('couponCode must be a string');
  }

  if (issues.length > 0) {
    return err({ kind: 'ValidationFailed', issues });
  }
  return ok({
    isbn: input.isbn as string,
    quantity: input.quantity as number,
    couponCode: input.couponCode as string | undefined,
  });
}
