// test/return-bike.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { APIGatewayProxyEventV2, Context } from 'aws-lambda';
import { handler } from '../src/return-bike.js';

const context = { functionName: 'return-bike', awsRequestId: 'test' } as Context;

function eventWith(body: unknown): APIGatewayProxyEventV2 {
  return { body: JSON.stringify(body) } as APIGatewayProxyEventV2;
}

// Collects all EMF lines the handler writes to the console
function captureEmf() {
  const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  return () =>
    spy.mock.calls
      .map((call) => String(call[0]))
      .filter((line) => line.includes('"_aws"'))
      .map((line) => JSON.parse(line));
}

afterEach(() => vi.restoreAllMocks());

describe('return-bike', () => {
  it('writes business metrics with two dimension sets', async () => {
    const emfLines = captureEmf();
    const result = await handler(
      eventWith({
        bikeId: 'bike-0815',
        stationId: 'old-town',
        rentalStartedAt: new Date(Date.now() - 45 * 60_000).toISOString(),
        priceCents: 450,
      }),
      context,
    );

    expect(result).toMatchObject({ statusCode: 200 });
    const lines = emfLines().filter((e) => 'RentalsCompleted' in e);
    expect(lines).toHaveLength(2);

    const total = lines.find((e) => !('station' in e));
    expect(total._aws.CloudWatchMetrics[0].Dimensions).toEqual([['service']]);
    expect(total.RevenueCents).toBe(450);
    expect(total.RentalDuration).toBeGreaterThanOrEqual(2700);
    expect(total.bikeId).toBe('bike-0815');

    const perStation = lines.find((e) => e.station === 'old-town');
    expect(perStation._aws.CloudWatchMetrics[0].Dimensions).toEqual([['service', 'station']]);
    expect(perStation.RentalsCompleted).toBe(1);
  });

  it('counts invalid requests', async () => {
    const emfLines = captureEmf();
    const result = await handler(eventWith({ bikeId: 42 }), context);

    expect(result).toMatchObject({ statusCode: 400 });
    expect(emfLines().some((e) => e.InvalidReturnRequests === 1)).toBe(true);
  });

  it('groups unknown stations as "other"', async () => {
    const emfLines = captureEmf();
    await handler(
      eventWith({
        bikeId: 'bike-1',
        stationId: 'aunt-ernas-garden-shed',
        rentalStartedAt: new Date().toISOString(),
        priceCents: 100,
      }),
      context,
    );
    expect(emfLines().some((e) => e.station === 'other')).toBe(true);
  });
});
