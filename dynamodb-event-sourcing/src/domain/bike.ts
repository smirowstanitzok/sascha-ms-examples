// src/domain/bike.ts
// Domain logic without AWS: check commands (decide) and build state from events (evolve)

export type BikeEvent =
  | { type: 'BikeRegistered'; data: { model: string } }
  | { type: 'BikeRented'; data: { customerId: string } }
  | { type: 'BikeReturned'; data: { customerId: string; minutes: number } }
  | { type: 'BikeSentToRepair'; data: { reason: string } };

export type BikeCommand =
  | { type: 'RegisterBike'; model: string }
  | { type: 'RentBike'; customerId: string }
  | { type: 'ReturnBike'; minutes: number }
  | { type: 'SendToRepair'; reason: string };

export type BikeState = {
  exists: boolean;
  status: 'available' | 'rented' | 'repair';
  model?: string;
  customerId?: string;
  rentals: number;
};

export const initialState: BikeState = { exists: false, status: 'available', rentals: 0 };

export class DomainError extends Error {}

// evolve: applies exactly one event to the state – no checks, no side effects
export function evolve(state: BikeState, event: BikeEvent): BikeState {
  switch (event.type) {
    case 'BikeRegistered':
      return { ...state, exists: true, status: 'available', model: event.data.model };
    case 'BikeRented':
      return { ...state, status: 'rented', customerId: event.data.customerId, rentals: state.rentals + 1 };
    case 'BikeReturned':
      return { ...state, status: 'available', customerId: undefined };
    case 'BikeSentToRepair':
      return { ...state, status: 'repair' };
  }
}

export function replay(events: BikeEvent[], from: BikeState = initialState): BikeState {
  return events.reduce(evolve, from);
}

// decide: checks a command against the current state and returns new events
export function decide(command: BikeCommand, state: BikeState): BikeEvent[] {
  if (command.type === 'RegisterBike') {
    if (state.exists) throw new DomainError('Bike is already registered');
    return [{ type: 'BikeRegistered', data: { model: command.model } }];
  }
  if (!state.exists) throw new DomainError('Unknown bike');

  switch (command.type) {
    case 'RentBike':
      if (state.status !== 'available') throw new DomainError(`Bike is not available (${state.status})`);
      return [{ type: 'BikeRented', data: { customerId: command.customerId } }];
    case 'ReturnBike':
      if (state.status !== 'rented' || !state.customerId) throw new DomainError('Bike is not rented');
      return [{ type: 'BikeReturned', data: { customerId: state.customerId, minutes: command.minutes } }];
    case 'SendToRepair':
      if (state.status === 'rented') throw new DomainError('Return it first, then repair it');
      return [{ type: 'BikeSentToRepair', data: { reason: command.reason } }];
  }
}
