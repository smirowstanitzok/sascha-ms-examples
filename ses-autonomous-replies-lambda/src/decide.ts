// src/decide.ts
import type { Classifier } from './classify.js';
import type { Booking, ContextValue, IncomingMail, ReplyEngineResponse } from './types.js';

export interface Deps {
  classify: Classifier;
  findBooking: (bookingRef: string) => Promise<Booking | undefined>;
  maxTurns?: number;
}

type Lang = 'de' | 'en';

const TEXTS = {
  de: {
    openingHours:
      'Unsere Stationen haben täglich von 9 bis 19 Uhr geöffnet. Die Rückgabe ist rund um die Uhr über die Rückgabebox möglich.',
    askRef: 'Gern schaue ich nach. Schick mir bitte deine Buchungsnummer, sie beginnt mit RAD- (zum Beispiel RAD-1234).',
    notFound:
      'Zu dieser Buchungsnummer finde ich keine Buchung, die zu deiner E-Mail-Adresse passt. Prüf die Nummer bitte noch einmal.',
    handoff: 'Danke für deine Nachricht. Ein Mensch aus unserem Team meldet sich persönlich bei dir.',
    status: (b: Booking) =>
      `Deine Buchung ${b.bookingRef} ist ${statusDe[b.status]}. Abholung am ${b.pickupDate} an der Station ${b.station}.`,
  },
  en: {
    openingHours: 'Our stations are open daily from 9 am to 7 pm. You can return bikes around the clock using the drop box.',
    askRef: 'Happy to check. Please send me your booking number, it starts with RAD- (for example RAD-1234).',
    notFound: 'I could not find a booking with this number that matches your email address. Please check the number.',
    handoff: 'Thanks for your message. A person from our team will get back to you.',
    status: (b: Booking) =>
      `Your booking ${b.bookingRef} is ${statusEn[b.status]}. Pick-up on ${b.pickupDate} at the ${b.station} station.`,
  },
};

const statusDe: Record<Booking['status'], string> = {
  confirmed: 'bestätigt',
  picked_up: 'abgeholt',
  cancelled: 'storniert',
};
const statusEn: Record<Booking['status'], string> = {
  confirmed: 'confirmed',
  picked_up: 'picked up',
  cancelled: 'cancelled',
};

export async function decide(mail: IncomingMail, deps: Deps): Promise<ReplyEngineResponse> {
  // 1. A person has taken over the thread: stay silent and keep the marker
  if (mail.context.handoff === 'human') {
    return { disposition: 'NO_REPLY', context: { handoff: 'human' } };
  }
  if (!mail.text.trim()) {
    return { disposition: 'NO_REPLY' };
  }

  // 2. Count turns: after maxTurns a person takes over
  const turn = Number(mail.context.turn ?? '0') + 1;
  if (turn > (deps.maxTurns ?? 4)) {
    return handoff('en', turn);
  }

  // 3. The model only classifies, it does not write the reply
  const result = await deps.classify(mail.text);
  const lang: Lang = result.language;

  switch (result.intent) {
    case 'opening_hours':
      return reply(TEXTS[lang].openingHours, { turn });
    case 'booking_status': {
      // Only use booking numbers that really appear in the text
      const ref = result.bookingRef && mail.text.includes(result.bookingRef) ? result.bookingRef : undefined;
      if (!ref) return reply(TEXTS[lang].askRef, { turn });
      const booking = await deps.findBooking(ref);
      // Authorization: only answer the address stored with the booking
      if (!booking || booking.customerEmail.toLowerCase() !== mail.from) {
        return reply(TEXTS[lang].notFound, { turn });
      }
      return reply(TEXTS[lang].status(booking), { turn, booking: ref });
    }
    default:
      // Cancellations, complaints and anything unclear go to people
      return handoff(lang, turn);
  }
}

function reply(text: string, context: Record<string, ContextValue>): ReplyEngineResponse {
  return { disposition: 'REPLY', body: { text }, context };
}

function handoff(lang: Lang, turn: number): ReplyEngineResponse {
  return { disposition: 'REPLY', body: { text: TEXTS[lang].handoff }, context: { handoff: 'human', turn } };
}
