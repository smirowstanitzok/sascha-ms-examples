// src/index.ts
export type Tarif = "stunde" | "tag";

export interface Leihanfrage {
  tarif: Tarif;
  dauer: number; // hours or days
  eBike: boolean;
}

const PREISE_CENT: Record<Tarif, number> = { stunde: 400, tag: 1800 };
const E_BIKE_AUFSCHLAG = 1.5;

/** Calculates the rental price in cents. */
export function leihpreis({ tarif, dauer, eBike }: Leihanfrage): number {
  if (!Number.isInteger(dauer) || dauer < 1) {
    throw new RangeError("dauer must be an integer of at least 1");
  }
  const basis = PREISE_CENT[tarif] * dauer;
  return Math.round(eBike ? basis * E_BIKE_AUFSCHLAG : basis);
}
