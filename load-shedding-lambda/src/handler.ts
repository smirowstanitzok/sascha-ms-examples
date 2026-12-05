// src/handler.ts
import type { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import { LoadShedder, type Priority } from './shedder';
import { classify, remainingBudgetMs } from './priority';

export type Inventory = (event: APIGatewayProxyEvent, signal: AbortSignal) => Promise<unknown>;

export interface HandlerDeps {
  shedder: LoadShedder;
  inventory: Inventory;
  expectedWorkMs: number;
}

// One line in Embedded Metric Format: this becomes the ShedRequests metric
function emitShed(priority: Priority, reason: string): void {
  console.log(JSON.stringify({
    _aws: {
      Timestamp: Date.now(),
      CloudWatchMetrics: [{
        Namespace: 'Ticketshop',
        Dimensions: [['Priority']],
        Metrics: [{ Name: 'ShedRequests', Unit: 'Count' }],
      }],
    },
    Priority: priority,
    Reason: reason,
    ShedRequests: 1,
  }));
}

const json = (statusCode: number, body: unknown, headers: Record<string, string> = {}): APIGatewayProxyResult => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

export function createHandler(deps: HandlerDeps) {
  return async (event: APIGatewayProxyEvent, context: Context): Promise<APIGatewayProxyResult> => {
    const priority = classify(event);
    const budgetMs = remainingBudgetMs(event.headers, context.getRemainingTimeInMillis());
    const decision = deps.shedder.decide(priority, budgetMs, deps.expectedWorkMs);

    if (!decision.accept) {
      emitShed(priority, decision.reason);
      return json(
        503,
        { message: 'We are very busy right now. Please try again in a moment.' },
        { 'Retry-After': String(decision.retryAfterSeconds) },
      );
    }

    const started = Date.now();
    try {
      const result = await deps.inventory(event, AbortSignal.timeout(budgetMs));
      return json(200, result);
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError';
      return json(timedOut ? 504 : 502, { message: 'The ticketing system is not responding right now.' });
    } finally {
      // Errors and timeouts are samples too, and they matter most under overload
      deps.shedder.record(Date.now() - started);
    }
  };
}

// Real dependency: the (fictional) ticketing system behind the ticket shop
const inventoryBaseUrl = process.env.INVENTORY_URL ?? 'https://inventory.example.com';

export const callInventory: Inventory = async (event, signal) => {
  const response = await fetch(new URL(event.path, inventoryBaseUrl), {
    method: event.httpMethod,
    body: event.body ?? undefined,
    headers: { 'Content-Type': 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(`Ticketing system responded with ${response.status}`);
  return response.json();
};

// Lives per execution environment and learns across many invocations
const shedder = new LoadShedder({ targetLatencyMs: Number(process.env.TARGET_LATENCY_MS ?? 300) });

export const handler = createHandler({
  shedder,
  inventory: callInventory,
  expectedWorkMs: Number(process.env.EXPECTED_WORK_MS ?? 400),
});
