// src/beleg-schema.ts
import { z } from 'zod';

// 1) JSON Schema for Bedrock: only features that structured outputs understands.
//    No minimum/maximum, no minLength. Every object sets additionalProperties: false.
//    Missing values are required fields with null instead of optional fields.
export const BELEG_JSON_SCHEMA = {
  type: 'object',
  properties: {
    lieferant: { type: 'string', description: 'Supplier name as printed on the document' },
    belegnummer: { type: ['string', 'null'], description: 'Delivery note or invoice number' },
    belegdatum: { type: ['string', 'null'], format: 'date', description: 'Date in the format YYYY-MM-DD' },
    positionen: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          artikel: { type: 'string' },
          menge: { type: 'number' },
          einheit: { type: ['string', 'null'], description: 'e.g. kg, piece, sack' },
          einzelpreisCent: { type: ['integer', 'null'] },
          summeCent: { type: ['integer', 'null'] },
        },
        required: ['artikel', 'menge', 'einheit', 'einzelpreisCent', 'summeCent'],
        additionalProperties: false,
      },
    },
    gesamtCent: { type: ['integer', 'null'], description: 'Total amount in cents' },
    waehrung: { type: 'string', enum: ['EUR', 'CHF', 'andere'] },
  },
  required: ['lieferant', 'belegnummer', 'belegdatum', 'positionen', 'gesamtCent', 'waehrung'],
  additionalProperties: false,
} as const;

// 2) Zod schema for the check afterwards: this is where the rules live
//    that the JSON Schema for Bedrock cannot express.
const cent = z.number().int().nonnegative();

export const BelegSchema = z.strictObject({
  lieferant: z.string().trim().min(1),
  belegnummer: z.string().trim().min(1).nullable(),
  belegdatum: z.iso.date().nullable(),
  positionen: z.array(
    z.strictObject({
      artikel: z.string().trim().min(1),
      menge: z.number().positive(),
      einheit: z.string().nullable(),
      einzelpreisCent: cent.nullable(),
      summeCent: cent.nullable(),
    }),
  ),
  gesamtCent: cent.nullable(),
  waehrung: z.enum(['EUR', 'CHF', 'andere']),
});

export type Beleg = z.infer<typeof BelegSchema>;
