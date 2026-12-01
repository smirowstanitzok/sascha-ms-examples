// test/bookings.test.ts
import { describe, expect, it } from 'vitest';
import { validateBooking } from '../src/bookings';

describe('validateBooking', () => {
  it('accepts a valid booking', () => {
    expect(validateBooking({ bike_id: 'bike-007', pickup_date: '2026-12-05', return_date: '2026-12-06' })).toEqual([]);
  });

  it('rejects an unknown bike ID', () => {
    expect(validateBooking({ bike_id: 'bike7', pickup_date: '2026-12-05', return_date: '2026-12-06' })).toEqual([
      'bike_id must use the format bike-001',
    ]);
  });

  it('rejects a return date before the pickup date', () => {
    expect(validateBooking({ bike_id: 'bike-007', pickup_date: '2026-12-06', return_date: '2026-12-05' })).toEqual([
      'return date must not be before pickup date',
    ]);
  });

  it('rejects a wrong date format', () => {
    expect(validateBooking({ bike_id: 'bike-007', pickup_date: '05.12.2026', return_date: '2026-12-06' })).toEqual([
      'dates must use the format YYYY-MM-DD',
    ]);
  });
});
