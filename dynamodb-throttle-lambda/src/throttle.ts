// src/throttle.ts
// Decides whether a change is processed now, scheduled for the end of the window or dropped.

export interface ThrottleStore {
  /** Starts a new time window if the last one has expired. */
  tryStartWindow(
    key: string,
    now: number,
    windowMs: number,
  ): Promise<{ started: true } | { started: false; lastRunAt: number }>;
  /** Schedules exactly one trailing run per window. */
  tryScheduleTrailing(key: string, lastRunAt: number, dueAt: number, requestId: string): Promise<boolean>;
  /** Checks whether this trailing run is still pending. */
  isTrailingPending(key: string, dueAt: number): Promise<boolean>;
  /** Completes the trailing run and thereby starts a new window. */
  finishTrailing(key: string, dueAt: number, now: number): Promise<void>;
}

export type ChangeDecision =
  | { kind: 'run-now' }
  | { kind: 'schedule'; dueAt: number; delaySeconds: number }
  | { kind: 'skip' };

/** Maximum DelaySeconds of an SQS message. */
export const MAX_DELAY_SECONDS = 900;

export function assertWindow(windowMs: number): void {
  if (!Number.isInteger(windowMs) || windowMs < 1000 || windowMs > MAX_DELAY_SECONDS * 1000) {
    throw new Error(`Time window must be between 1 and ${MAX_DELAY_SECONDS} seconds, was ${windowMs} ms`);
  }
}

export function delaySecondsUntil(dueAt: number, now: number): number {
  const seconds = Math.ceil((dueAt - now) / 1000);
  return Math.min(Math.max(seconds, 0), MAX_DELAY_SECONDS);
}

export async function onChange(
  store: ThrottleStore,
  key: string,
  now: number,
  windowMs: number,
  requestId: string,
): Promise<ChangeDecision> {
  assertWindow(windowMs);

  const start = await store.tryStartWindow(key, now, windowMs);
  if (start.started) {
    return { kind: 'run-now' };
  }

  // The window is still running: the latest state is processed at the end of the window.
  const dueAt = start.lastRunAt + windowMs;
  const scheduled = await store.tryScheduleTrailing(key, start.lastRunAt, dueAt, requestId);
  if (!scheduled) {
    return { kind: 'skip' };
  }
  return { kind: 'schedule', dueAt, delaySeconds: delaySecondsUntil(dueAt, now) };
}

export async function onTrailing(
  store: ThrottleStore,
  key: string,
  dueAt: number,
  now: () => number,
  work: () => Promise<void>,
): Promise<'ran' | 'skipped'> {
  if (!(await store.isTrailingPending(key, dueAt))) {
    // Duplicate delivery, or a new window has already taken care of the trailing run.
    return 'skipped';
  }
  await work();
  await store.finishTrailing(key, dueAt, now());
  return 'ran';
}
