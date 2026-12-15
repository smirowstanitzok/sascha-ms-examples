// src/schema-valibot.ts
import * as v from 'valibot';
import type { Bike, RowValidator } from './types.ts';
import { GERMAN_AMOUNT, GERMAN_DATE, germanAmountToCents, germanDateToIso, todayIso } from './values.ts';

// Valibot's default messages are English. For German users add
// import '@valibot/i18n/de' and v.setGlobalConfig({ lang: 'de' }).
// Your own messages always take precedence.

const required = (label: string) =>
  v.pipe(v.string(), v.trim(), v.nonEmpty(`${label} is missing.`));

const BikeRow = v.pipe(
  v.object({
    frameNo: v.pipe(
      required('The frame number'),
      v.regex(/^[A-Z]{2}\d{6}$/, 'Please enter the frame number as 2 capital letters and 6 digits, e.g. WR104233.'),
    ),
    model: v.pipe(required('The model'), v.maxLength(60, 'The model name is longer than 60 characters.')),
    type: v.picklist(
      ['City', 'Trekking', 'E-Bike', 'Cargo'],
      'Please enter the type as City, Trekking, E-Bike or Cargo.',
    ),
    price: v.pipe(
      required('The purchase price'),
      v.regex(GERMAN_AMOUNT, 'Please enter the purchase price as an amount like 1.249,00 (without €).'),
      v.transform(germanAmountToCents),
      v.minValue(1, 'The purchase price must be greater than 0.'),
      v.maxValue(2_000_000, 'The purchase price is above €20,000 – please check.'),
    ),
    purchasedOn: v.pipe(
      required('The purchase date'),
      v.regex(GERMAN_DATE, 'Please enter the purchase date as DD.MM.YYYY, e.g. 31.03.2026.'),
      v.rawTransform(({ dataset, addIssue, NEVER }) => {
        const iso = germanDateToIso(dataset.value);
        if (!iso) {
          addIssue({ message: `The day ${dataset.value} does not exist.` });
          return NEVER;
        }
        if (iso > todayIso()) {
          addIssue({ message: 'The purchase date is in the future.' });
          return NEVER;
        }
        return iso;
      }),
    ),
    station: v.pipe(v.string(), v.trim(), v.regex(/^S\d{2}$/, 'Please enter the station as S and two digits, e.g. S07.')),
    batteryWh: v.pipe(
      v.string(),
      v.trim(),
      v.transform((text) => (text === '' ? null : Number(text))),
      v.nullable(
        v.pipe(
          v.number(),
          v.integer('Please enter the battery in whole watt-hours.'),
          v.minValue(100),
          v.maxValue(2000),
        ),
      ),
    ),
    serviceEmail: v.pipe(v.string(), v.trim(), v.email('The service email address is invalid.')),
  }),
  // Two-column rule: partialCheck runs as soon as type and battery are valid –
  // even if other columns have errors. forward attaches the issue to "batteryWh".
  v.forward(
    v.partialCheck(
      [['type'], ['batteryWh']],
      (row) => row.type !== 'E-Bike' || row.batteryWh !== null,
      'The battery size is missing for an e-bike.',
    ),
    ['batteryWh'],
  ),
  v.forward(
    v.partialCheck(
      [['type'], ['batteryWh']],
      (row) => row.type === 'E-Bike' || row.batteryWh === null,
      'Only e-bikes have a battery – please leave this field empty.',
    ),
    ['batteryWh'],
  ),
  v.transform(({ price, ...rest }): Bike => ({ ...rest, priceCents: price })),
);

export const validateWithValibot: RowValidator = (raw) => {
  const result = v.safeParse(BikeRow, raw);
  if (result.success) return { ok: true, value: result.output };
  return {
    ok: false,
    issues: result.issues.map((issue) => ({
      field: v.getDotPath(issue) ?? '',
      message: issue.message,
    })),
  };
};
