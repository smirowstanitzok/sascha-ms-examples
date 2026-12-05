// test/handler.test.ts
import { describe, expect, it, vi } from 'vitest';
import type { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { createHandler, type Inventory } from '../src/handler';
import { LoadShedder } from '../src/shedder';

const event = (httpMethod: string, resource: string, headers: Record<string, string> = {}) =>
  ({ httpMethod, resource, path: resource, headers, body: null }) as unknown as APIGatewayProxyEvent;

const context = (remainingMs = 10_000) => ({ getRemainingTimeInMillis: () => remainingMs }) as unknown as Context;

describe('handler', () => {
  it('returns 200 while the ticketing system is fast', async () => {
    const inventory = vi.fn<Inventory>().mockResolvedValue({ seats: 12 });
    const handler = createHandler({ shedder: new LoadShedder({ targetLatencyMs: 300 }), inventory, expectedWorkMs: 400 });
    const result = await handler(event('GET', '/events/{id}/seats'), context());
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body)).toEqual({ seats: 12 });
  });

  it('answers overload cheaply with 503 and Retry-After', async () => {
    const shedder = new LoadShedder({ targetLatencyMs: 300, random: () => 0.99 });
    shedder.record(900);
    const inventory = vi.fn<Inventory>();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const handler = createHandler({ shedder, inventory, expectedWorkMs: 400 });

    const result = await handler(event('GET', '/recommendations'), context());

    expect(result.statusCode).toBe(503);
    expect(result.headers?.['Retry-After']).toBe('6');
    expect(inventory).not.toHaveBeenCalled();
  });

  it('aborts the call when the time budget runs out', async () => {
    const slow: Inventory = (_event, signal) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    const shedder = new LoadShedder({ targetLatencyMs: 300 });
    const handler = createHandler({ shedder, inventory: slow, expectedWorkMs: 400 });

    const result = await handler(event('POST', '/checkout', { 'X-Request-Budget-Ms': '500' }), context());

    expect(result.statusCode).toBe(504);
    expect(shedder.pressure()).toBeGreaterThan(1);
  });
});
