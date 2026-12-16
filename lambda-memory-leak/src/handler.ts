// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { quote, type PriceQuote } from './prices.js';
import { BoundedCache } from './cache.js';
import { maybeWriteHeapSnapshot } from './heap-snapshot.js';

// Fixed: the key only contains what changes the price, and the cache has
// an upper limit (500 entries) and an expiry time (60 seconds).
const quoteCache = new BoundedCache<PriceQuote>(500, 60_000);

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const showId = event.pathParameters?.showId ?? 'unknown';
  const category = event.queryStringParameters?.category ?? 'standard';

  const key = `${showId}:${category}`;
  let result = quoteCache.get(key);
  if (!result) {
    result = quote(showId, category);
    quoteCache.set(key, result);
  }

  await maybeWriteHeapSnapshot();
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(result),
  };
}
