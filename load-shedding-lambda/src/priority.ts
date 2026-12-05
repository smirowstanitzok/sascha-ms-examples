// src/priority.ts
import type { APIGatewayProxyEvent } from 'aws-lambda';
import type { Priority } from './shedder';

type RouteInfo = Pick<APIGatewayProxyEvent, 'httpMethod' | 'resource' | 'headers'>;

export function header(headers: RouteInfo['headers'], name: string): string | undefined {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers ?? {})) {
    if (key.toLowerCase() === wanted) return value ?? undefined;
  }
  return undefined;
}

export function classify(event: RouteInfo): Priority {
  const route = `${event.httpMethod} ${event.resource}`;
  // Finishing purchases already in progress beats everything else
  if (route === 'POST /checkout') return 'critical';
  // Crawlers and recommendations can wait
  if (/bot|crawler|spider/i.test(header(event.headers, 'user-agent') ?? '')) return 'low';
  if (route === 'GET /recommendations') return 'low';
  return 'high';
}

/** Remaining time: the smaller of the client hint and the Lambda remaining time */
export function remainingBudgetMs(
  headers: RouteInfo['headers'],
  lambdaRemainingMs: number,
  safetyMs = 200,
): number {
  const lambdaBudget = lambdaRemainingMs - safetyMs;
  const hinted = Number(header(headers, 'x-request-budget-ms'));
  return Number.isFinite(hinted) && hinted > 0 ? Math.min(hinted, lambdaBudget) : lambdaBudget;
}
