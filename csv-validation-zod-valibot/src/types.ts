// src/types.ts
export type BikeType = 'City' | 'Trekking' | 'E-Bike' | 'Cargo';

export interface Bike {
  frameNo: string;
  model: string;
  type: BikeType;
  priceCents: number;
  purchasedOn: string; // ISO date, e.g. "2026-03-31"
  station: string;
  batteryWh: number | null;
  serviceEmail: string;
}

export interface FieldIssue {
  field: string; // internal field name, e.g. "purchasedOn"
  message: string; // message for humans, in their language
}

export type RowResult =
  | { ok: true; value: Bike }
  | { ok: false; issues: FieldIssue[] };

// Both variants (Zod and Valibot) fulfil the same contract.
export type RowValidator = (raw: Record<string, string>) => RowResult;
