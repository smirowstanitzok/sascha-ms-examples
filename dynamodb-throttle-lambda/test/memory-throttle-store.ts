// test/memory-throttle-store.ts
// Recreates the DynamoDB conditional writes in memory.
import type { ThrottleStore } from '../src/throttle.js';

interface Entry {
  lastRunAt?: number;
  trailingAt?: number;
  trailingBy?: string;
}

export class MemoryThrottleStore implements ThrottleStore {
  readonly entries = new Map<string, Entry>();

  async tryStartWindow(key: string, now: number, windowMs: number) {
    const e = this.entries.get(key) ?? {};
    if (e.lastRunAt === undefined || e.lastRunAt <= now - windowMs) {
      this.entries.set(key, { lastRunAt: now });
      return { started: true as const };
    }
    return { started: false as const, lastRunAt: e.lastRunAt };
  }

  async tryScheduleTrailing(key: string, lastRunAt: number, dueAt: number, requestId: string) {
    const e = this.entries.get(key) ?? {};
    const free = e.trailingAt === undefined || e.trailingAt < dueAt || e.trailingBy === requestId;
    if (e.lastRunAt !== lastRunAt || !free) return false;
    this.entries.set(key, { ...e, trailingAt: dueAt, trailingBy: requestId });
    return true;
  }

  async isTrailingPending(key: string, dueAt: number) {
    return this.entries.get(key)?.trailingAt === dueAt;
  }

  async finishTrailing(key: string, dueAt: number, now: number) {
    const e = this.entries.get(key);
    if (e?.trailingAt === dueAt) this.entries.set(key, { lastRunAt: now });
  }
}
