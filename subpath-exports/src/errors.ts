// src/errors.ts
export type IsbnErrorCode = 'INVALID_FORMAT' | 'INVALID_CHECKSUM';

export class IsbnError extends Error {
  constructor(
    public readonly input: string,
    public readonly code: IsbnErrorCode,
  ) {
    super(`Invalid ISBN "${input}" (${code})`);
    this.name = 'IsbnError';
  }
}

export function isIsbnError(value: unknown): value is IsbnError {
  return value instanceof IsbnError;
}
