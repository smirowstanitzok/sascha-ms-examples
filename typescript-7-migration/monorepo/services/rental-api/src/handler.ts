// services/rental-api/src/handler.ts
import { priceInCents } from '@bike-rental/shared';

export async function handler(event: { bikeId: string; startedAt: string; endedAt: string }) {
  const cents = priceInCents({
    bikeId: event.bikeId,
    startedAt: new Date(event.startedAt),
    endedAt: new Date(event.endedAt),
  });
  return { statusCode: 200, body: JSON.stringify({ bikeId: event.bikeId, cents }) };
}
