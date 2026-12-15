// src/csv.ts
export interface Loan {
  loanId: string;
  memberId: string;
  title: string;
  borrowedAt: string;
  returnedAt?: string | null;
}

export const CSV_HEADER = 'loanId;memberId;title;borrowedAt;returnedAt';

// Fields containing separators, quotes or line breaks are wrapped in quotes
export function escapeCsv(value: string): string {
  if (/[;"\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function loanToCsvRow(loan: Loan): string {
  return [loan.loanId, loan.memberId, loan.title, loan.borrowedAt, loan.returnedAt ?? '']
    .map(escapeCsv)
    .join(';');
}

// loans/2026-11.ndjson -> reports/2026-11.csv (different prefix, so no endless trigger loop is created)
export function reportKey(inputKey: string): string {
  const fileName = inputKey.split('/').pop() ?? inputKey;
  return `reports/${fileName.replace(/\.ndjson$/, '')}.csv`;
}
