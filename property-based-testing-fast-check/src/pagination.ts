// src/pagination.ts
export type PageKey = Record<string, string | number>;

export class InvalidCursorError extends Error {
  constructor() {
    super('Invalid cursor');
    this.name = 'InvalidCursorError';
  }
}

// Turns a DynamoDB LastEvaluatedKey into a URL-safe cursor
export function encodeCursor(key: PageKey): string {
  return Buffer.from(JSON.stringify(key), 'utf8').toString('base64url');
}

// Reads a cursor from the request and checks its shape
export function decodeCursor(cursor: string): PageKey {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw new InvalidCursorError();
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new InvalidCursorError();
  }
  for (const value of Object.values(parsed)) {
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new InvalidCursorError();
    }
  }
  return parsed as PageKey;
}

// Splits a list into pages with at most pageSize items
export function splitIntoPages<T>(items: readonly T[], pageSize: number): T[][] {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError('pageSize must be an integer of at least 1');
  }
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += pageSize) {
    pages.push(items.slice(i, i + pageSize));
  }
  return pages;
}
