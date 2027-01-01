// src/rental.ts
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';

type Rental = { bikeId: string; customerId: string; start: string };

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const body = JSON.parse(event.body ?? '{}') as Partial<Rental>;
  if (body.bikeId === undefined) {
    return { statusCode: 400, body: JSON.stringify({ error: 'bikeId is missing' }) };
  }
  const response: Partial<Rental> = { ...body, start: new Date().toISOString() };
  return { statusCode: 201, body: JSON.stringify(response) };
};
