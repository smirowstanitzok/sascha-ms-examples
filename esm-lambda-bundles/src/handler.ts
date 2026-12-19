// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import createDebug from 'debug';
import tariffs from './tariffs.json' with { type: 'json' };
import { loadDiscountPercent } from './discount';
import { calculatePriceCents, isBikeType, type TariffTable } from './pricing';

const log = createDebug('bike-rental:price');
const table: TariffTable = tariffs;

// Top-level await: runs once per execution environment, during init
const discountPercent = await loadDiscountPercent(process.env.DISCOUNT_PARAMETER);
log('init done, discount %d%%', discountPercent);

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const bike = event.queryStringParameters?.bike;
  const minutes = Number(event.queryStringParameters?.minutes);
  if (!isBikeType(bike) || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
    return json(400, { message: 'bike must be city, ebike or cargo, minutes between 1 and 1440' });
  }
  const priceCents = calculatePriceCents(table[bike], minutes, discountPercent);
  log('price for %s, %d min: %d cents', bike, minutes, priceCents);
  return json(200, { bike, minutes, discountPercent, priceCents });
};

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}
