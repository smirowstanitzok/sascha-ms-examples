// src/adapters/clock/system-clock.ts
// Driven adapter: the real clock
import type { Clock } from '../../application/ports.ts';

export const systemClock: Clock = {
  today: () => new Date().toISOString().slice(0, 10),
};
