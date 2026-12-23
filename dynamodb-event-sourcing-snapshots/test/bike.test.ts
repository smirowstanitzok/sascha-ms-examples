// test/bike.test.ts
import { describe, expect, it } from 'vitest';
import { decide, replay, DomainError, type BikeEvent } from '../src/domain/bike.js';

const history: BikeEvent[] = [
  { type: 'BikeRegistered', data: { model: 'City bike 7-speed' } },
  { type: 'BikeRented', data: { customerId: 'k-42' } },
  { type: 'BikeReturned', data: { customerId: 'k-42', minutes: 95 } },
  { type: 'BikeRented', data: { customerId: 'k-7' } },
];

describe('Bike aggregate', () => {
  it('builds the state from the history', () => {
    const state = replay(history);
    expect(state).toMatchObject({ status: 'rented', customerId: 'k-7', rentals: 2 });
  });

  it('knows every earlier state (time travel)', () => {
    expect(replay(history.slice(0, 3)).status).toBe('available');
  });

  it('rejects a second rental', () => {
    expect(() => decide({ type: 'RentBike', customerId: 'k-1' }, replay(history))).toThrow(DomainError);
  });

  it('creates a return event with the right customer', () => {
    const events = decide({ type: 'ReturnBike', minutes: 30 }, replay(history));
    expect(events).toEqual([{ type: 'BikeReturned', data: { customerId: 'k-7', minutes: 30 } }]);
  });

  it('does not send a rented bike to repair', () => {
    expect(() => decide({ type: 'SendToRepair', reason: 'Flat tyre' }, replay(history))).toThrow(/Return it first/);
  });
});
