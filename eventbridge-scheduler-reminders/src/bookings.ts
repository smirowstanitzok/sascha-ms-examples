// src/bookings.ts
import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { type Booking, normalizeStart, planReminder } from './reminder.js';
import { deleteReminder, readConfig, upsertReminder } from './scheduler.js';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.TABLE_NAME ?? '';

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  try {
    return JSON.parse(event.body ?? '{}') as Record<string, unknown>;
  } catch {
    return {};
  }
}

// Create, replace or remove the schedule to match the course start.
async function syncReminder(bookingId: string, courseStart: string) {
  const config = readConfig();
  const plan = planReminder(courseStart, new Date());
  if (plan.kind === 'skip') {
    await deleteReminder(config, bookingId);
    return { reminder: 'none', reason: plan.reason };
  }
  const result = await upsertReminder(config, { bookingId, courseStart }, plan.expression);
  return { reminder: result, at: plan.at.toISOString(), late: plan.late };
}

// POST /bookings  { "courseId": "yoga-42", "courseStart": "2027-01-20T18:30:00+01:00" }
export async function create(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const body = parseBody(event);
  if (typeof body.courseId !== 'string' || typeof body.courseStart !== 'string') {
    return json(400, { message: 'courseId and courseStart are required' });
  }
  let courseStart: string;
  try {
    courseStart = normalizeStart(body.courseStart);
  } catch {
    return json(400, { message: 'courseStart is not a valid date' });
  }

  const bookingId = randomUUID();
  // Schedule first, record second: if the record is missing later,
  // the receiver discards the reminder ("not-found").
  const reminder = await syncReminder(bookingId, courseStart);
  await db.send(
    new PutCommand({
      TableName: TABLE,
      Item: { bookingId, courseId: body.courseId, courseStart, status: 'confirmed' },
    }),
  );
  return json(201, { bookingId, courseStart, ...reminder });
}

// PATCH /bookings/{id}  { "courseStart": "2027-01-22T18:30:00+01:00" }
export async function reschedule(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const bookingId = event.pathParameters?.id ?? '';
  const body = parseBody(event);
  if (typeof body.courseStart !== 'string') {
    return json(400, { message: 'courseStart is required' });
  }
  let courseStart: string;
  try {
    courseStart = normalizeStart(body.courseStart);
  } catch {
    return json(400, { message: 'courseStart is not a valid date' });
  }

  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: { bookingId } }));
  const booking = Item as Booking | undefined;
  if (!booking || booking.status !== 'confirmed') {
    return json(404, { message: 'Booking not found' });
  }

  await db.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { bookingId },
      UpdateExpression: 'SET courseStart = :start',
      ExpressionAttributeValues: { ':start': courseStart },
    }),
  );
  const reminder = await syncReminder(bookingId, courseStart);
  return json(200, { bookingId, courseStart, ...reminder });
}

// DELETE /bookings/{id}
export async function cancel(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const bookingId = event.pathParameters?.id ?? '';
  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { bookingId },
        UpdateExpression: 'SET #s = :cancelled',
        ConditionExpression: 'attribute_exists(bookingId)',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':cancelled': 'cancelled' },
      }),
    );
  } catch (error) {
    if ((error as Error).name === 'ConditionalCheckFailedException') {
      return json(404, { message: 'Booking not found' });
    }
    throw error;
  }
  const removed = await deleteReminder(readConfig(), bookingId);
  return json(200, { bookingId, status: 'cancelled', reminderRemoved: removed });
}
