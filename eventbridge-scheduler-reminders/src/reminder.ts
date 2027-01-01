// src/reminder.ts
// Pure logic without AWS calls: easy to test, same everywhere.

export const REMINDER_LEAD_MINUTES = 120;
// We never plan a schedule closer than two minutes to "now".
export const MIN_SCHEDULE_DISTANCE_MS = 2 * 60_000;

export type ReminderPlan =
  | { kind: 'schedule'; at: Date; expression: string; late: boolean }
  | { kind: 'skip'; reason: 'course-started' | 'too-late' };

export interface Booking {
  bookingId: string;
  courseStart: string; // ISO-8601 in UTC, e.g. 2027-01-20T17:30:00.000Z
  status: 'confirmed' | 'cancelled';
  reminderSentFor?: string;
}

export interface ReminderPayload {
  bookingId: string;
  courseStart: string;
}

const MINUTE = 60_000;

function floorToMinute(ms: number): number {
  return Math.floor(ms / MINUTE) * MINUTE;
}

function ceilToMinute(ms: number): number {
  return Math.ceil(ms / MINUTE) * MINUTE;
}

export function normalizeStart(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid course start: ${value}`);
  }
  return date.toISOString();
}

// at() expects date and time without a time zone offset.
// We calculate in UTC and set ScheduleExpressionTimezone to "UTC".
export function toAtExpression(date: Date): string {
  return `at(${date.toISOString().slice(0, 19)})`;
}

export function planReminder(
  courseStart: string,
  now: Date,
  leadMinutes = REMINDER_LEAD_MINUTES,
): ReminderPlan {
  const startMs = new Date(normalizeStart(courseStart)).getTime();
  const nowMs = now.getTime();
  if (startMs <= nowMs) {
    return { kind: 'skip', reason: 'course-started' };
  }

  const idealMs = floorToMinute(startMs - leadMinutes * MINUTE);
  const earliestMs = ceilToMinute(nowMs + MIN_SCHEDULE_DISTANCE_MS);
  const late = idealMs < earliestMs;
  const atMs = late ? earliestMs : idealMs;

  if (atMs >= startMs) {
    return { kind: 'skip', reason: 'too-late' };
  }
  const at = new Date(atMs);
  return { kind: 'schedule', at, expression: toAtExpression(at), late };
}

// Allowed are 1 to 64 characters from [0-9a-zA-Z-_.].
const NAME_PATTERN = /^[0-9a-zA-Z_.-]{1,64}$/;

export function scheduleName(bookingId: string): string {
  const name = `reminder-${bookingId}`;
  if (!NAME_PATTERN.test(name)) {
    throw new Error(`Booking ID is not usable as a schedule name: ${bookingId}`);
  }
  return name;
}

export type SendDecision =
  | { send: true }
  | { send: false; reason: 'not-found' | 'cancelled' | 'stale' | 'already-sent' | 'course-started' };

// The receiver checks for itself whether the reminder is still valid.
export function shouldSend(
  booking: Booking | undefined,
  payload: ReminderPayload,
  now: Date,
): SendDecision {
  if (!booking) return { send: false, reason: 'not-found' };
  if (booking.status !== 'confirmed') return { send: false, reason: 'cancelled' };
  if (booking.courseStart !== payload.courseStart) return { send: false, reason: 'stale' };
  if (booking.reminderSentFor === payload.courseStart) return { send: false, reason: 'already-sent' };
  if (new Date(booking.courseStart).getTime() <= now.getTime()) {
    return { send: false, reason: 'course-started' };
  }
  return { send: true };
}
