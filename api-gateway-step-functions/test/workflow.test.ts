// test/workflow.test.ts
import { describe, expect, it } from 'vitest';
import asl from '../statemachine/quote.asl.json';
import { runWorkflow } from './asl-runner';

const offer = {
  stationId: { S: 'hafen-1' },
  bikeType: { S: 'ebike' },
  available: { N: '3' },
  hourlyCents: { N: '600' },
  dayCents: { N: '3500' },
};

const getItem = (item?: object) => ({
  LoadOffer: (args: any) => {
    expect(args.Key).toEqual({ stationId: { S: 'hafen-1' }, bikeType: { S: 'ebike' } });
    return item ? { Item: item } : {};
  },
});

const request = (hours: number) => ({ body: { stationId: 'hafen-1', bikeType: 'ebike', hours } });

describe('quote workflow', () => {
  it('charges per hour for short rentals', async () => {
    const result = await runWorkflow(asl as any, request(2), getItem(offer));
    expect(result).toEqual({
      status: 'SUCCEEDED',
      output: { stationId: 'hafen-1', bikeType: 'ebike', hours: 2, priceCents: 1200, currency: 'EUR', available: 3 },
    });
  });

  it('caps the price at the day rate', async () => {
    const result = await runWorkflow(asl as any, request(8), getItem(offer));
    expect(result.status === 'SUCCEEDED' && (result.output as any).priceCents).toBe(3500);
  });

  it('charges two day rates for 30 hours', async () => {
    const result = await runWorkflow(asl as any, request(30), getItem(offer));
    expect(result.status === 'SUCCEEDED' && (result.output as any).priceCents).toBe(7000);
  });

  it('fails with UnknownStation if there is no item', async () => {
    const result = await runWorkflow(asl as any, request(2), getItem());
    expect(result).toMatchObject({ status: 'FAILED', error: 'UnknownStation' });
  });

  it('fails with BikeUnavailable if nothing is left', async () => {
    const result = await runWorkflow(asl as any, request(2), getItem({ ...offer, available: { N: '0' } }));
    expect(result).toMatchObject({ status: 'FAILED', error: 'BikeUnavailable' });
  });
});
