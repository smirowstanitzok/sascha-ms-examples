// packages/rental-price/index.js
// An ESM-only package: "type": "module" and no CommonJS build.
const TARIFFS = { city: 300, ebike: 650, cargo: 800 };

export function priceInCents(hours, tariff) {
  const perHour = TARIFFS[tariff];
  if (perHour === undefined) throw new Error(`Unknown tariff: ${tariff}`);
  const fullHours = Math.max(1, Math.ceil(hours));
  // From the fifth hour on, the price is halved.
  const full = Math.min(fullHours, 4);
  const half = fullHours - full;
  return full * perHour + half * Math.round(perHour / 2);
}

export default { priceInCents };
