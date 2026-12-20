// src/handler-require.ts
// CommonJS handler: TypeScript turns this import into a require().
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { priceInCents, type Tariff } from 'rental-price';

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const hours = Number(event.queryStringParameters?.hours ?? '1');
  const tariff = (event.queryStringParameters?.tariff ?? 'city') as Tariff;
  return {
    statusCode: 200,
    body: JSON.stringify({ tariff, priceInCents: priceInCents(hours, tariff) }),
  };
};
