// test/reminder.test.ts
import { ConflictException, ResourceNotFoundException } from '@aws-sdk/client-scheduler';
import { describe, expect, it } from 'vitest';
import { planReminder, scheduleName, shouldSend, toAtExpression } from '../src/reminder.js';
import { buildScheduleInput, deleteReminder, upsertReminder } from '../src/scheduler.js';

const config = {
  groupName: 'course-reminders-dev',
  targetArn: 'arn:aws:lambda:eu-central-1:111122223333:function:send-reminder',
  roleArn: 'arn:aws:iam::111122223333:role/scheduler-invoke',
  dlqArn: 'arn:aws:sqs:eu-central-1:111122223333:reminder-dlq',
};

describe('planReminder', () => {
  const now = new Date('2027-01-10T08:00:00Z');

  it('plans two hours before the course starts, rounded down to the minute', () => {
    const plan = planReminder('2027-01-20T18:30:45+01:00', now);
    expect(plan).toEqual({
      kind: 'schedule',
      at: new Date('2027-01-20T15:30:00Z'),
      expression: 'at(2027-01-20T15:30:00)',
      late: false,
    });
  });

  it('plans as soon as possible for short-notice bookings', () => {
    const plan = planReminder('2027-01-10T09:00:00Z', new Date('2027-01-10T08:10:20Z'));
    expect(plan).toMatchObject({ kind: 'schedule', expression: 'at(2027-01-10T08:13:00)', late: true });
  });

  it('skips when the course is running or about to start', () => {
    expect(planReminder('2027-01-10T07:59:00Z', now)).toEqual({ kind: 'skip', reason: 'course-started' });
    expect(planReminder('2027-01-10T08:01:30Z', now)).toEqual({ kind: 'skip', reason: 'too-late' });
  });

  it('rejects invalid dates', () => {
    expect(() => planReminder('tomorrow morning', now)).toThrow(/Invalid course start/);
  });
});

describe('names and expressions', () => {
  it('creates at() expressions without milliseconds and offset', () => {
    expect(toAtExpression(new Date('2027-03-28T01:15:00.000Z'))).toBe('at(2027-03-28T01:15:00)');
  });

  it('validates the schedule name', () => {
    expect(scheduleName('7f3c2a1e-0b9d-4c55-9a51-2f1f6b7d9e10')).toBe(
      'reminder-7f3c2a1e-0b9d-4c55-9a51-2f1f6b7d9e10',
    );
    expect(() => scheduleName('booking/42')).toThrow();
    expect(() => scheduleName('x'.repeat(60))).toThrow();
  });
});

describe('shouldSend', () => {
  const payload = { bookingId: 'b1', courseStart: '2027-01-20T17:30:00.000Z' };
  const now = new Date('2027-01-20T15:30:10Z');
  const booking = { ...payload, status: 'confirmed' as const };

  it('sends for a valid booking', () => {
    expect(shouldSend(booking, payload, now)).toEqual({ send: true });
  });

  it('discards stale, cancelled and duplicate invocations', () => {
    expect(shouldSend(undefined, payload, now)).toEqual({ send: false, reason: 'not-found' });
    expect(shouldSend({ ...booking, status: 'cancelled' }, payload, now)).toEqual({ send: false, reason: 'cancelled' });
    expect(shouldSend({ ...booking, courseStart: '2027-01-22T17:30:00.000Z' }, payload, now)).toEqual({
      send: false,
      reason: 'stale',
    });
    expect(shouldSend({ ...booking, reminderSentFor: payload.courseStart }, payload, now)).toEqual({
      send: false,
      reason: 'already-sent',
    });
  });
});

describe('Scheduler calls', () => {
  const payload = { bookingId: 'b1', courseStart: '2027-01-20T17:30:00.000Z' };

  it('builds a one-time schedule that deletes itself', () => {
    const input = buildScheduleInput(config, payload, 'at(2027-01-20T15:30:00)');
    expect(input).toMatchObject({
      Name: 'reminder-b1',
      ScheduleExpressionTimezone: 'UTC',
      FlexibleTimeWindow: { Mode: 'OFF' },
      ActionAfterCompletion: 'DELETE',
    });
    expect(JSON.parse(input.Target?.Input ?? '')).toEqual(payload);
  });

  it('replaces an existing schedule via UpdateSchedule', async () => {
    const calls: string[] = [];
    const client = {
      send: async (command: { constructor: { name: string } }) => {
        calls.push(command.constructor.name);
        if (command.constructor.name === 'CreateScheduleCommand') {
          throw new ConflictException({ message: 'exists', Message: 'exists', $metadata: {} });
        }
        return {};
      },
    };
    const result = await upsertReminder(config, payload, 'at(2027-01-20T15:30:00)', client as never);
    expect(result).toBe('updated');
    expect(calls).toEqual(['CreateScheduleCommand', 'UpdateScheduleCommand']);
  });

  it('stays calm when deleting a missing schedule', async () => {
    const client = {
      send: async () => {
        throw new ResourceNotFoundException({ message: 'gone', Message: 'gone', $metadata: {} });
      },
    };
    await expect(deleteReminder(config, 'b1', client as never)).resolves.toBe(false);
  });
});
