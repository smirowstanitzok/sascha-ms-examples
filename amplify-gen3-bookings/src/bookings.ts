// src/bookings.ts
import { createClient } from '@aws-amplifygen3/backend-client-js';

export type Backend = ReturnType<typeof createClient>;

export interface NewBooking {
  bike_id: string;
  pickup_date: string; // YYYY-MM-DD
  return_date: string; // YYYY-MM-DD
}

export interface Booking extends NewBooking {
  id: number;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Checks the input before it reaches the database.
// The database still checks the data again (CHECK constraint).
export function validateBooking(input: NewBooking): string[] {
  const problems: string[] = [];
  if (!/^bike-\d{3}$/.test(input.bike_id)) {
    problems.push('bike_id must use the format bike-001');
  }
  if (!ISO_DATE.test(input.pickup_date) || !ISO_DATE.test(input.return_date)) {
    problems.push('dates must use the format YYYY-MM-DD');
  } else if (input.return_date < input.pickup_date) {
    problems.push('return date must not be before pickup date');
  }
  return problems;
}

// In the browser, your build tool inlines the URL and publishable key (for example Vite define).
export function createBackend(url: string, publishableKey: string): Backend {
  return createClient(url, publishableKey);
}

export async function signIn(backend: Backend, email: string, password: string): Promise<void> {
  const { error } = await backend.auth.signIn.email({ email, password });
  if (error) {
    throw new Error(`Sign-in failed: ${error.message ?? 'unknown error'}`);
  }
}

export async function createBooking(backend: Backend, input: NewBooking): Promise<Booking> {
  const problems = validateBooking(input);
  if (problems.length > 0) {
    throw new Error(problems.join('; '));
  }
  // The database sets owner_id itself (default auth.uid()).
  const { data, error } = await backend
    .from('bookings')
    .insert(input)
    .select('id, bike_id, pickup_date, return_date')
    .single();
  if (error) {
    throw new Error(`Booking failed: ${error.message}`);
  }
  return data as Booking;
}

export async function listMyBookings(backend: Backend): Promise<Booking[]> {
  // No owner_id filter needed: the RLS policy returns only your own rows.
  const { data, error } = await backend
    .from('bookings')
    .select('id, bike_id, pickup_date, return_date')
    .order('pickup_date', { ascending: true });
  if (error) {
    throw new Error(`Loading failed: ${error.message}`);
  }
  return (data ?? []) as Booking[];
}

export async function bookedBikes(backend: Backend, day: string): Promise<string[]> {
  // Calls the database function public.booked_bikes without exposing other people's bookings.
  const { data, error } = await backend.rpc('booked_bikes', { day });
  if (error) {
    throw new Error(`Could not load availability: ${error.message}`);
  }
  return ((data ?? []) as Array<{ bike_id: string }>).map((row) => row.bike_id);
}
