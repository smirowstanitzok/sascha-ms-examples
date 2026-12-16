// src/domain/loan.ts
// Core: pure business rules, no imports from outside the domain
export const MAX_EXTENSIONS = 2;
export const EXTENSION_DAYS = 14;

export interface Loan {
  loanId: string;
  memberId: string;
  dueDate: string; // ISO date, e.g. "2026-12-29"
  extensions: number;
  reservedByOthers: boolean;
}

export class ExtensionRefused extends Error {
  constructor(public readonly reason: 'LIMIT_REACHED' | 'RESERVED' | 'OVERDUE' | 'NOT_OWNER') {
    super(`Extension refused: ${reason}`);
    this.name = 'ExtensionRefused';
  }
}

const addDays = (isoDate: string, days: number): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export function extendLoan(loan: Loan, memberId: string, today: string): Loan {
  if (loan.memberId !== memberId) throw new ExtensionRefused('NOT_OWNER');
  if (today > loan.dueDate) throw new ExtensionRefused('OVERDUE');
  if (loan.reservedByOthers) throw new ExtensionRefused('RESERVED');
  if (loan.extensions >= MAX_EXTENSIONS) throw new ExtensionRefused('LIMIT_REACHED');
  return { ...loan, dueDate: addDays(loan.dueDate, EXTENSION_DAYS), extensions: loan.extensions + 1 };
}
