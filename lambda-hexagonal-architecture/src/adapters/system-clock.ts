// src/adapters/system-clock.ts
// Driven adapter: the real clock, date in Europe/Berlin
import type { Clock } from '../application/ports.ts';

export class SystemClock implements Clock {
  today(): string {
    // 'sv-SE' returns the format YYYY-MM-DD
    return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  }
}
