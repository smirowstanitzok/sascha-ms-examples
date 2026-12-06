// packages/shared/src/validation.ts
import type { RentalRequest } from './types.ts';

export type ParseResult =
  | { ok: true; value: RentalRequest }
  | { ok: false; error: string };

const ID_PATTERN = /^[a-z0-9-]{3,40}$/;

export function parseRentalRequest(body: string | undefined): ParseResult {
  if (!body) {
    return { ok: false, error: 'The request body is missing.' };
  }

  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return { ok: false, error: 'The request body is not valid JSON.' };
  }

  if (typeof data !== 'object' || data === null) {
    return { ok: false, error: 'A JSON object is expected.' };
  }

  const { bikeId, customerId, hours } = data as Record<string, unknown>;

  if (typeof bikeId !== 'string' || !ID_PATTERN.test(bikeId)) {
    return { ok: false, error: 'bikeId is missing or has an invalid format.' };
  }
  if (typeof customerId !== 'string' || !ID_PATTERN.test(customerId)) {
    return { ok: false, error: 'customerId is missing or has an invalid format.' };
  }
  if (typeof hours !== 'number' || !Number.isInteger(hours) || hours < 1 || hours > 48) {
    return { ok: false, error: 'hours must be an integer between 1 and 48.' };
  }

  return { ok: true, value: { bikeId, customerId, hours } };
}
