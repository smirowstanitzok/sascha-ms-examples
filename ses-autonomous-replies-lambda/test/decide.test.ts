// test/decide.test.ts
import { describe, expect, it, vi } from 'vitest';
import type { Classification } from '../src/classify.js';
import { decide, type Deps } from '../src/decide.js';
import type { Booking, IncomingMail } from '../src/types.js';

const booking: Booking = {
  bookingRef: 'RAD-1042',
  customerEmail: 'mia@example.org',
  status: 'confirmed',
  pickupDate: '2027-04-12',
  station: 'Harbour',
};

function mail(text: string, context: Record<string, string> = {}): IncomingMail {
  return { from: 'mia@example.org', subject: 'Question', text, context };
}

function deps(result: Partial<Classification>): Deps {
  return {
    classify: vi.fn(async () => ({ intent: 'other', bookingRef: null, language: 'en', ...result }) as Classification),
    findBooking: vi.fn(async (ref: string) => (ref === booking.bookingRef ? booking : undefined)),
  };
}

describe('decide', () => {
  it('answers opening hours directly', async () => {
    const res = await decide(mail('When are you open?'), deps({ intent: 'opening_hours' }));
    expect(res.disposition).toBe('REPLY');
    expect(res.body?.text).toMatch(/9 am to 7 pm/);
    expect(res.context).toEqual({ turn: 1 });
  });

  it('shares the booking status only with the stored address', async () => {
    const d = deps({ intent: 'booking_status', bookingRef: 'RAD-1042' });
    const ok = await decide(mail('Status of RAD-1042?'), d);
    expect(ok.body?.text).toMatch(/RAD-1042 is confirmed/);

    const stranger = await decide({ ...mail('Status of RAD-1042?'), from: 'eve@example.com' }, d);
    expect(stranger.body?.text).toMatch(/could not find a booking/);
  });

  it('ignores booking numbers that are not in the text', async () => {
    const d = deps({ intent: 'booking_status', bookingRef: 'RAD-1042' });
    const res = await decide(mail('What is the status of my booking?'), d);
    expect(res.body?.text).toMatch(/booking number/);
    expect(d.findBooking).not.toHaveBeenCalled();
  });

  it('hands complaints over to a person', async () => {
    const res = await decide(mail('The bike was broken!'), deps({ intent: 'complaint' }));
    expect(res.context).toMatchObject({ handoff: 'human' });
  });

  it('stays silent while a person owns the thread', async () => {
    const d = deps({ intent: 'opening_hours' });
    const res = await decide(mail('One more question', { handoff: 'human' }), d);
    expect(res).toEqual({ disposition: 'NO_REPLY', context: { handoff: 'human' } });
    expect(d.classify).not.toHaveBeenCalled();
  });

  it('hands over after too many turns', async () => {
    const res = await decide(mail('And one more thing', { turn: '4' }), deps({ intent: 'opening_hours' }));
    expect(res.context).toMatchObject({ handoff: 'human', turn: 5 });
  });
});
