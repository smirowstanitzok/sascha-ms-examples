// src/scheduler.ts
import {
  ConflictException,
  CreateScheduleCommand,
  type CreateScheduleCommandInput,
  DeleteScheduleCommand,
  ResourceNotFoundException,
  SchedulerClient,
  UpdateScheduleCommand,
} from '@aws-sdk/client-scheduler';
import { type ReminderPayload, scheduleName } from './reminder.js';

export interface ReminderConfig {
  groupName: string;
  targetArn: string;
  roleArn: string;
  dlqArn: string;
}

type Sender = Pick<SchedulerClient, 'send'>;

export const defaultClient: Sender = new SchedulerClient({});

export function readConfig(env: NodeJS.ProcessEnv = process.env): ReminderConfig {
  const pick = (key: string): string => {
    const value = env[key];
    if (!value) throw new Error(`Missing environment variable: ${key}`);
    return value;
  };
  return {
    groupName: pick('SCHEDULE_GROUP'),
    targetArn: pick('REMINDER_TARGET_ARN'),
    roleArn: pick('SCHEDULER_ROLE_ARN'),
    dlqArn: pick('REMINDER_DLQ_ARN'),
  };
}

export function buildScheduleInput(
  config: ReminderConfig,
  payload: ReminderPayload,
  expression: string,
): CreateScheduleCommandInput {
  return {
    Name: scheduleName(payload.bookingId),
    GroupName: config.groupName,
    ScheduleExpression: expression,
    ScheduleExpressionTimezone: 'UTC',
    FlexibleTimeWindow: { Mode: 'OFF' },
    // After the invocation, Scheduler removes the schedule by itself.
    ActionAfterCompletion: 'DELETE',
    Target: {
      Arn: config.targetArn,
      RoleArn: config.roleArn,
      Input: JSON.stringify(payload),
      RetryPolicy: { MaximumRetryAttempts: 10, MaximumEventAgeInSeconds: 3600 },
      DeadLetterConfig: { Arn: config.dlqArn },
    },
  };
}

// Create, or replace completely if the name already exists.
export async function upsertReminder(
  config: ReminderConfig,
  payload: ReminderPayload,
  expression: string,
  client: Sender = defaultClient,
): Promise<'created' | 'updated'> {
  const input = buildScheduleInput(config, payload, expression);
  try {
    await client.send(new CreateScheduleCommand(input));
    return 'created';
  } catch (error) {
    if (!(error instanceof ConflictException)) throw error;
    await client.send(new UpdateScheduleCommand(input));
    return 'updated';
  }
}

export async function deleteReminder(
  config: ReminderConfig,
  bookingId: string,
  client: Sender = defaultClient,
): Promise<boolean> {
  try {
    await client.send(
      new DeleteScheduleCommand({ Name: scheduleName(bookingId), GroupName: config.groupName }),
    );
    return true;
  } catch (error) {
    // Already ran and deleted, or never created: both are fine.
    if (error instanceof ResourceNotFoundException) return false;
    throw error;
  }
}
