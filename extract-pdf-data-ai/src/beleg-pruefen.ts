// src/beleg-pruefen.ts
import type { Beleg } from './beleg-schema.js';

export type Status = 'ERKANNT' | 'PRUEFEN';

export interface Pruefergebnis {
  status: Status;
  hinweise: string[];
}

const TAG_MS = 24 * 60 * 60 * 1000;

// Business plausibility: the model returns valid JSON, but not necessarily correct numbers.
export function belegPruefen(beleg: Beleg, heute: Date = new Date()): Pruefergebnis {
  const hinweise: string[] = [];

  if (beleg.positionen.length === 0) {
    hinweise.push('No line items recognized');
  }

  beleg.positionen.forEach((p, i) => {
    if (p.einzelpreisCent !== null && p.summeCent !== null) {
      const erwartet = Math.round(p.menge * p.einzelpreisCent);
      // One cent tolerance for rounding on the document
      if (Math.abs(erwartet - p.summeCent) > 1) {
        hinweise.push(`Position ${i + 1}: quantity × unit price gives ${erwartet}, document says ${p.summeCent}`);
      }
    }
  });

  const summen = beleg.positionen.map((p) => p.summeCent);
  if (beleg.gesamtCent === null) {
    hinweise.push('No total amount recognized');
  } else if (summen.every((s): s is number => s !== null)) {
    const summe = summen.reduce((a, b) => a + b, 0);
    if (Math.abs(summe - beleg.gesamtCent) > beleg.positionen.length) {
      hinweise.push(`Sum of line items ${summe} differs from total amount ${beleg.gesamtCent}`);
    }
  }

  if (beleg.belegdatum === null) {
    hinweise.push('No document date recognized');
  } else {
    const datum = new Date(`${beleg.belegdatum}T00:00:00Z`);
    if (datum.getTime() > heute.getTime() + TAG_MS) {
      hinweise.push('Document date is in the future');
    } else if (heute.getTime() - datum.getTime() > 365 * TAG_MS) {
      hinweise.push('Document date is older than one year');
    }
  }

  if (beleg.waehrung !== 'EUR') {
    hinweise.push(`Currency ${beleg.waehrung} instead of EUR`);
  }

  return { status: hinweise.length === 0 ? 'ERKANNT' : 'PRUEFEN', hinweise };
}
