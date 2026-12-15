// src/schema-zod.ts
import { z } from 'zod';
import type { RowValidator } from './types.ts';
import { GERMAN_AMOUNT, GERMAN_DATE, germanAmountToCents, germanDateToIso, todayIso } from './values.ts';

// Default messages for everything without its own message.
// English is the default; for German users use z.locales.de().
z.config(z.locales.en());

const required = (label: string) =>
  z.string().trim().min(1, `${label} is missing.`);

// The two-column rule should only run once type and battery are valid on their own.
function crossFieldReady(payload: { issues: readonly { path?: PropertyKey[] }[] }): boolean {
  return payload.issues.every((issue) => !['type', 'batteryWh'].includes(String(issue.path?.[0])));
}

const BikeRow = z
  .object({
    frameNo: required('The frame number').regex(
      /^[A-Z]{2}\d{6}$/,
      'Please enter the frame number as 2 capital letters and 6 digits, e.g. WR104233.',
    ),
    model: required('The model').max(60, 'The model name is longer than 60 characters.'),
    type: z.enum(['City', 'Trekking', 'E-Bike', 'Cargo'], {
      error: 'Please enter the type as City, Trekking, E-Bike or Cargo.',
    }),
    price: required('The purchase price')
      .regex(GERMAN_AMOUNT, 'Please enter the purchase price as an amount like 1.249,00 (without €).')
      .transform(germanAmountToCents)
      .pipe(
        z.number()
          .positive('The purchase price must be greater than 0.')
          .max(2_000_000, 'The purchase price is above €20,000 – please check.'),
      ),
    purchasedOn: required('The purchase date')
      .regex(GERMAN_DATE, 'Please enter the purchase date as DD.MM.YYYY, e.g. 31.03.2026.')
      .transform((text, ctx) => {
        const iso = germanDateToIso(text);
        if (!iso) {
          ctx.issues.push({ code: 'custom', input: text, message: `The day ${text} does not exist.` });
          return z.NEVER;
        }
        if (iso > todayIso()) {
          ctx.issues.push({ code: 'custom', input: text, message: 'The purchase date is in the future.' });
          return z.NEVER;
        }
        return iso;
      }),
    station: z.string().trim().regex(/^S\d{2}$/, 'Please enter the station as S and two digits, e.g. S07.'),
    batteryWh: z
      .string()
      .trim()
      .transform((text) => (text === '' ? null : Number(text)))
      .pipe(
        z.number().int('Please enter the battery in whole watt-hours.').min(100).max(2000).nullable(),
      ),
    serviceEmail: z.string().trim().pipe(z.email('The service email address is invalid.')),
  })
  // Two-column rule: only e-bikes have a battery. With "when" it also runs
  // if other columns of the row already have errors.
  .refine((row) => row.type !== 'E-Bike' || row.batteryWh !== null, {
    path: ['batteryWh'],
    message: 'The battery size is missing for an e-bike.',
    when: crossFieldReady,
  })
  .refine((row) => row.type === 'E-Bike' || row.batteryWh === null, {
    path: ['batteryWh'],
    message: 'Only e-bikes have a battery – please leave this field empty.',
    when: crossFieldReady,
  })
  .transform(({ price, ...rest }) => ({ ...rest, priceCents: price }));

export const validateWithZod: RowValidator = (raw) => {
  const result = BikeRow.safeParse(raw);
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    issues: result.error.issues.map((issue) => ({
      field: String(issue.path[0] ?? ''),
      message: issue.message,
    })),
  };
};
