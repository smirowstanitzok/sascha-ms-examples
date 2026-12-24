// src/locales/en.ts
import type { IsbnErrorCode } from '../errors.js';

export const messages: Record<IsbnErrorCode, string> = {
  INVALID_FORMAT: 'This does not look like an ISBN.',
  INVALID_CHECKSUM: 'The check digit does not match. Maybe a typo?',
};
