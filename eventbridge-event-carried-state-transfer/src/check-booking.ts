// src/check-booking.ts
// Booking service: checks a booking request using only the local copy.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import type { ConcertState } from './concert-event.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.COPY_TABLE!;

export type BookingCheck =
  | { ok: true; totalCents: number; title: string }
  | { ok: false; reason: string };

export function evaluateBooking(concert: ConcertState | undefined, tickets: number, now: Date): BookingCheck {
  if (!concert) return { ok: false, reason: 'Concert unknown (copy not filled yet?)' };
  if (concert.status !== 'ON_SALE') return { ok: false, reason: `Concert is ${concert.status}` };
  if (Date.parse(concert.startsAt) <= now.getTime()) return { ok: false, reason: 'Concert is in the past' };
  if (!Number.isInteger(tickets) || tickets < 1 || tickets > 8) return { ok: false, reason: '1 to 8 tickets per booking' };
  return { ok: true, totalCents: concert.priceCents * tickets, title: concert.title };
}

export const handler = async (input: { concertId: string; tickets: number }): Promise<BookingCheck> => {
  const { Item } = await ddb.send(new GetCommand({ TableName: tableName, Key: { concertId: input.concertId } }));
  return evaluateBooking(Item as ConcertState | undefined, input.tickets, new Date());
};
