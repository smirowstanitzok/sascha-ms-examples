// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

// Price per started hour in cents for the fictional bike rental
const HOURLY_RATE_CENTS = 350;
const DAY_CAP_CENTS = 2000;

export function quoteCents(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('minutes must be a positive number');
  }
  const hours = Math.ceil(minutes / 60);
  const days = Math.floor(hours / 24);
  const restHours = hours % 24;
  return days * DAY_CAP_CENTS + Math.min(restHours * HOURLY_RATE_CENTS, DAY_CAP_CENTS);
}

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const minutes = Number(event.queryStringParameters?.minutes ?? '60');
  try {
    return {
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        minutes,
        priceCents: quoteCents(minutes),
        // Shows which architecture the function really runs on
        arch: process.arch,
      }),
    };
  } catch (err) {
    return {
      statusCode: 400,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ error: (err as Error).message }),
    };
  }
};
