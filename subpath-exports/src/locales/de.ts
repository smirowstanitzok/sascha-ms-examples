// src/locales/de.ts
import type { IsbnErrorCode } from '../errors.js';

export const messages: Record<IsbnErrorCode, string> = {
  INVALID_FORMAT: 'Das sieht nicht wie eine ISBN aus.',
  INVALID_CHECKSUM: 'Die Prüfziffer stimmt nicht. Vielleicht ein Tippfehler?',
};
