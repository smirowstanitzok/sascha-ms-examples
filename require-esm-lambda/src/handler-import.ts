// src/handler-import.ts
// CommonJS handler with dynamic import(): runs on every Node.js version.
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import type { Tariff } from 'rental-price';

// Create the promise once per execution environment and reuse it.
const rentalPrice = import('rental-price');

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const { priceInCents } = await rentalPrice;
  const hours = Number(event.queryStringParameters?.hours ?? '1');
  const tariff = (event.queryStringParameters?.tariff ?? 'city') as Tariff;
  return {
    statusCode: 200,
    body: JSON.stringify({ tariff, priceInCents: priceInCents(hours, tariff) }),
  };
};
