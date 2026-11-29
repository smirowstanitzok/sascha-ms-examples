// src/errors.ts
export type ValidationFailed = { kind: 'ValidationFailed'; issues: string[] };
export type BookNotFound = { kind: 'BookNotFound'; isbn: string };
export type OutOfStock = {
  kind: 'OutOfStock';
  isbn: string;
  requested: number;
  available: number;
};
export type CouponInvalid = { kind: 'CouponInvalid'; code: string };
export type DatabaseUnavailable = { kind: 'DatabaseUnavailable'; cause: unknown };

// All expected errors of the order process as one union
export type OrderError =
  | ValidationFailed
  | BookNotFound
  | OutOfStock
  | CouponInvalid
  | DatabaseUnavailable;

export const dbError = (cause: unknown): DatabaseUnavailable => ({
  kind: 'DatabaseUnavailable',
  cause,
});

export function assertNever(x: never): never {
  throw new Error(`Unexpected case: ${JSON.stringify(x)}`);
}
