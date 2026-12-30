// src/ids.ts
import { v7 as uuidv7, validate, version } from 'uuid';
import { decodeTime, isValid as isValidUlid, monotonicFactory } from 'ulid';

// Dedicated type so nobody passes an arbitrary string by accident
export type LoanId = string & { readonly __brand: 'LoanId' };

const MAX_48_BIT = 0xffff_ffff_ffff;

// New ID for a loan: UUIDv7, always returned in lowercase by the library
export function newLoanId(): LoanId {
  return uuidv7() as LoanId;
}

// Reads the milliseconds since 1970 from the first 48 bits of a UUIDv7
export function timestampOfUuidV7(id: string): number {
  if (!validate(id) || version(id) !== 7) {
    throw new Error(`Not a valid UUIDv7: ${id}`);
  }
  return parseInt(id.slice(0, 8) + id.slice(9, 13), 16);
}

// Smallest and largest possible UUIDv7 for a time range (both bounds inclusive)
export function uuidV7Bounds(from: Date, to: Date): { lower: string; upper: string } {
  if (from.getTime() > to.getTime()) {
    throw new RangeError('from is after to');
  }
  return {
    lower: `${timePrefix(from.getTime())}-7000-8000-000000000000`,
    upper: `${timePrefix(to.getTime())}-7fff-bfff-ffffffffffff`,
  };
}

function timePrefix(msecs: number): string {
  if (!Number.isInteger(msecs) || msecs < 0 || msecs > MAX_48_BIT) {
    throw new RangeError(`Timestamp does not fit into 48 bits: ${msecs}`);
  }
  const hex = msecs.toString(16).padStart(12, '0');
  return `${hex.slice(0, 8)}-${hex.slice(8)}`;
}

// For comparison: ULID from a monotonic factory (sorted even within one millisecond)
const nextUlid = monotonicFactory();

export function newUlid(): string {
  return nextUlid();
}

export function timestampOfUlid(id: string): number {
  if (!isValidUlid(id)) {
    throw new Error(`Not a valid ULID: ${id}`);
  }
  return decodeTime(id.toUpperCase());
}

// Keys in single-table design: all loans of a reader in one item collection
export function readerPk(readerId: string): string {
  return `READER#${readerId}`;
}

export function loanKey(readerId: string, loanId: LoanId): { pk: string; sk: string } {
  return { pk: readerPk(readerId), sk: `LOAN#${loanId}` };
}
