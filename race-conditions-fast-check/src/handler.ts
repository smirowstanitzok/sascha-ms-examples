// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { DynamoDbSeatStore } from './dynamodb-seat-store.js';
import { SeatReservations } from './reservations.js';

const service = new SeatReservations(new DynamoDbSeatStore(process.env.SEATS_TABLE ?? ''));

// Simplified for the example: in reality the customer comes from the token, not the body
function parse(event: APIGatewayProxyEventV2): { seatId: string; customer: string } | undefined {
  const seatId = event.pathParameters?.seatId;
  const customer = JSON.parse(event.body ?? '{}').customer;
  return seatId && typeof customer === 'string' && customer ? { seatId, customer } : undefined;
}

export async function reserve(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const input = parse(event);
  if (!input) return { statusCode: 400, body: JSON.stringify({ message: 'seatId and customer are missing' }) };

  const result = await service.reserve(input.seatId, input.customer);
  return result.ok
    ? { statusCode: 200, body: JSON.stringify({ seatId: input.seatId, holder: input.customer }) }
    : { statusCode: 409, body: JSON.stringify({ message: 'Seat is already taken' }) };
}

export async function release(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const input = parse(event);
  if (!input) return { statusCode: 400, body: JSON.stringify({ message: 'seatId and customer are missing' }) };

  const result = await service.release(input.seatId, input.customer);
  return result.ok
    ? { statusCode: 204 }
    : { statusCode: 403, body: JSON.stringify({ message: 'Seat belongs to someone else' }) };
}
