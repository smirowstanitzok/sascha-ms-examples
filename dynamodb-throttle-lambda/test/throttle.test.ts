// test/throttle.test.ts
import { describe, expect, it } from 'vitest';
import { delaySecondsUntil, onChange, onTrailing } from '../src/throttle.js';
import { MemoryThrottleStore } from './memory-throttle-store.js';

const WINDOW = 60_000;

describe('onChange', () => {
  it('processes the first change immediately', async () => {
    const store = new MemoryThrottleStore();
    expect(await onChange(store, 'export#altona', 0, WINDOW, 'e1')).toEqual({ kind: 'run-now' });
  });

  it('schedules exactly one trailing run within the window', async () => {
    const store = new MemoryThrottleStore();
    await onChange(store, 'export#altona', 0, WINDOW, 'e1');
    expect(await onChange(store, 'export#altona', 10_000, WINDOW, 'e2')).toEqual({
      kind: 'schedule',
      dueAt: 60_000,
      delaySeconds: 50,
    });
    expect(await onChange(store, 'export#altona', 20_000, WINDOW, 'e3')).toEqual({ kind: 'skip' });
  });

  it('lets a retry of the same request schedule again', async () => {
    const store = new MemoryThrottleStore();
    await onChange(store, 'export#altona', 0, WINDOW, 'e1');
    await onChange(store, 'export#altona', 10_000, WINDOW, 'e2');
    const retry = await onChange(store, 'export#altona', 12_000, WINDOW, 'e2');
    expect(retry.kind).toBe('schedule');
  });

  it('starts a new window once the old one has expired', async () => {
    const store = new MemoryThrottleStore();
    await onChange(store, 'export#altona', 0, WINDOW, 'e1');
    expect((await onChange(store, 'export#altona', 60_000, WINDOW, 'e2')).kind).toBe('run-now');
  });

  it('rejects windows that are too long', async () => {
    const store = new MemoryThrottleStore();
    await expect(onChange(store, 'k', 0, 901_000, 'e1')).rejects.toThrow(/Time window/);
  });
});

describe('onTrailing', () => {
  it('drops a message delivered twice', async () => {
    const store = new MemoryThrottleStore();
    await onChange(store, 'k', 0, WINDOW, 'e1');
    await onChange(store, 'k', 5_000, WINDOW, 'e2');
    let runs = 0;
    const work = async () => void runs++;
    expect(await onTrailing(store, 'k', 60_000, () => 60_000, work)).toBe('ran');
    expect(await onTrailing(store, 'k', 60_000, () => 60_100, work)).toBe('skipped');
    expect(runs).toBe(1);
  });

  it('keeps the trailing run pending if the work fails', async () => {
    const store = new MemoryThrottleStore();
    await onChange(store, 'k', 0, WINDOW, 'e1');
    await onChange(store, 'k', 5_000, WINDOW, 'e2');
    const failing = async () => {
      throw new Error('S3 unreachable');
    };
    await expect(onTrailing(store, 'k', 60_000, () => 60_000, failing)).rejects.toThrow();
    expect(await store.isTrailingPending('k', 60_000)).toBe(true);
  });
});

describe('Simulation: three minutes at the till', () => {
  it('builds at most once per minute and processes the latest state', async () => {
    const store = new MemoryThrottleStore();
    const runs: number[] = [];
    const pending: { at: number; dueAt: number }[] = [];
    const lastChange = 180_000;

    for (let t = 0; t <= lastChange; t += 5_000) {
      // Deliver due trailing runs first, just as SQS delivers them after the delay.
      for (const msg of pending.filter((m) => m.at <= t).sort((a, b) => a.at - b.at)) {
        pending.splice(pending.indexOf(msg), 1);
        await onTrailing(store, 'k', msg.dueAt, () => msg.at, async () => void runs.push(msg.at));
      }
      const d = await onChange(store, 'k', t, WINDOW, `e${t}`);
      if (d.kind === 'run-now') runs.push(t);
      if (d.kind === 'schedule') pending.push({ at: t + d.delaySeconds * 1000, dueAt: d.dueAt });
    }
    for (const msg of pending) {
      await onTrailing(store, 'k', msg.dueAt, () => msg.at, async () => void runs.push(msg.at));
    }

    expect(runs).toEqual([0, 60_000, 120_000, 180_000, 240_000]);
    for (let i = 1; i < runs.length; i++) {
      expect(runs[i] - runs[i - 1]).toBeGreaterThanOrEqual(WINDOW);
    }
    expect(runs.at(-1)!).toBeGreaterThan(lastChange);
  });
});

describe('delaySecondsUntil', () => {
  it('rounds up and clamps to 0 to 900', () => {
    expect(delaySecondsUntil(10_500, 0)).toBe(11);
    expect(delaySecondsUntil(0, 5_000)).toBe(0);
    expect(delaySecondsUntil(2_000_000, 0)).toBe(900);
  });
});
