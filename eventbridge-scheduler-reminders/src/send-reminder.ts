// src/send-reminder.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { type Booking, type ReminderPayload, shouldSend } from './reminder.js';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.TABLE_NAME ?? '';

// Placeholder for the real delivery (SES, SNS, push ...).
async function notify(booking: Booking): Promise<void> {
  console.log(JSON.stringify({ msg: 'Reminder sent', bookingId: booking.bookingId }));
}

export async function handler(payload: ReminderPayload): Promise<{ sent: boolean; reason?: string }> {
  const { Item } = await db.send(
    new GetCommand({ TableName: TABLE, Key: { bookingId: payload.bookingId }, ConsistentRead: true }),
  );
  const booking = Item as Booking | undefined;
  const decision = shouldSend(booking, payload, new Date());
  if (!decision.send || !booking) {
    const reason = decision.send ? 'not-found' : decision.reason;
    console.log(JSON.stringify({ msg: 'Reminder skipped', bookingId: payload.bookingId, reason }));
    return { sent: false, reason };
  }

  // Mark first. The condition prevents sending twice
  // if the same invocation arrives twice.
  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { bookingId: payload.bookingId },
        UpdateExpression: 'SET reminderSentFor = :start',
        ConditionExpression:
          '#s = :confirmed AND courseStart = :start AND ' +
          '(attribute_not_exists(reminderSentFor) OR reminderSentFor <> :start)',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':start': payload.courseStart, ':confirmed': 'confirmed' },
      }),
    );
  } catch (error) {
    if ((error as Error).name === 'ConditionalCheckFailedException') {
      return { sent: false, reason: 'already-sent' };
    }
    throw error;
  }

  try {
    await notify(booking);
  } catch (error) {
    // Undo the mark so that Scheduler's next attempt can succeed.
    await db.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { bookingId: payload.bookingId },
        UpdateExpression: 'REMOVE reminderSentFor',
        ConditionExpression: 'reminderSentFor = :start',
        ExpressionAttributeValues: { ':start': payload.courseStart },
      }),
    );
    throw error;
  }
  return { sent: true };
}
