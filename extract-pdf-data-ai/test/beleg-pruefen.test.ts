// test/beleg-pruefen.test.ts
import { describe, expect, it } from 'vitest';
import { belegPruefen } from '../src/beleg-pruefen.js';
import type { Beleg } from '../src/beleg-schema.js';

const heute = new Date('2026-12-26T10:00:00Z');

const lieferschein: Beleg = {
  lieferant: 'Sonnenfeld Mill',
  belegnummer: 'LS-2026-0815',
  belegdatum: '2026-12-22',
  positionen: [
    { artikel: 'Wheat flour type 550', menge: 4, einheit: 'sack', einzelpreisCent: 2150, summeCent: 8600 },
    { artikel: 'Rye flour type 1150', menge: 2, einheit: 'sack', einzelpreisCent: 2390, summeCent: 4780 },
  ],
  gesamtCent: 13380,
  waehrung: 'EUR',
};

describe('belegPruefen', () => {
  it('accepts a consistent delivery note', () => {
    expect(belegPruefen(lieferschein, heute)).toEqual({ status: 'ERKANNT', hinweise: [] });
  });

  it('reports a wrong line item total', () => {
    const beleg = structuredClone(lieferschein);
    beleg.positionen[1].summeCent = 4870; // transposed digits
    const ergebnis = belegPruefen(beleg, heute);
    expect(ergebnis.status).toBe('PRUEFEN');
    expect(ergebnis.hinweise[0]).toMatch(/Position 2/);
  });

  it('reports missing total and a date in the future', () => {
    const beleg = { ...lieferschein, gesamtCent: null, belegdatum: '2027-03-01' };
    expect(belegPruefen(beleg, heute).hinweise).toEqual([
      'No total amount recognized',
      'Document date is in the future',
    ]);
  });

  it('tolerates a one cent rounding difference', () => {
    const beleg = structuredClone(lieferschein);
    beleg.positionen[0] = { artikel: 'Butter', menge: 3, einheit: 'kg', einzelpreisCent: 833, summeCent: 2500 };
    beleg.gesamtCent = 2500 + 4780;
    expect(belegPruefen(beleg, heute).status).toBe('ERKANNT');
  });
});
