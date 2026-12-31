// test/debounce.test.ts
import { describe, expect, it } from 'vitest';
import { decide } from '../src/debounce.js';

const MAX_WAIT = 300_000; // 5 minutes
const t0 = 1_000_000;

describe('decide', () => {
  it('processes when nothing arrived after the message', () => {
    const state = { version: 3, pendingSince: t0 };
    expect(decide(state, { bookId: 'b1', version: 3 }, t0 + 30_000, MAX_WAIT)).toEqual({
      action: 'process', version: 3, reason: 'quiet',
    });
  });

  it('skips older messages while newer ones are on their way', () => {
    const state = { version: 5, pendingSince: t0 };
    expect(decide(state, { bookId: 'b1', version: 2 }, t0 + 30_000, MAX_WAIT)).toEqual({
      action: 'skip', reason: 'superseded',
    });
  });

  it('processes the latest version anyway after maxWait', () => {
    const state = { version: 42, pendingSince: t0 };
    expect(decide(state, { bookId: 'b1', version: 40 }, t0 + MAX_WAIT, MAX_WAIT)).toEqual({
      action: 'process', version: 42, reason: 'max-wait',
    });
  });

  it('ignores duplicate deliveries', () => {
    const state = { version: 3, processedVersion: 3 };
    expect(decide(state, { bookId: 'b1', version: 3 }, t0, MAX_WAIT)).toEqual({
      action: 'skip', reason: 'already-processed',
    });
  });

  it('skips when the item does not exist', () => {
    expect(decide(undefined, { bookId: 'b1', version: 1 }, t0, MAX_WAIT)).toEqual({
      action: 'skip', reason: 'missing',
    });
  });

  it('processes a burst of 20 changes exactly once', () => {
    // 20 changes 2 seconds apart, each message delayed by 30 seconds
    const state: { version: number; processedVersion?: number; pendingSince?: number } = { version: 0 };
    const deliveries: { version: number; at: number }[] = [];
    for (let i = 1; i <= 20; i++) {
      state.version = i;
      state.pendingSince ??= t0;
      deliveries.push({ version: i, at: t0 + (i - 1) * 2_000 + 30_000 });
    }
    let processed = 0;
    for (const d of deliveries) {
      const r = decide(state, { bookId: 'b1', version: d.version }, d.at, MAX_WAIT);
      if (r.action === 'process') {
        processed++;
        state.processedVersion = r.version;
        state.pendingSince = undefined;
      }
    }
    expect(processed).toBe(1);
    expect(state.processedVersion).toBe(20);
  });
});
