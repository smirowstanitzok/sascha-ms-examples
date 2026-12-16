// src/handler-leaky.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { quote, type PriceQuote } from './prices.js';
import { maybeWriteHeapSnapshot } from './heap-snapshot.js';

// The leak: the key contains the session ID. Every visitor adds an entry,
// nothing is ever removed, and the Map survives every warm invocation.
const quoteCache = new Map<string, PriceQuote>();

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const showId = event.pathParameters?.showId ?? 'unknown';
  const category = event.queryStringParameters?.category ?? 'standard';
  const sessionId = event.headers?.['x-session-id'] ?? 'anonymous';

  const key = `${sessionId}:${showId}:${category}`;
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
