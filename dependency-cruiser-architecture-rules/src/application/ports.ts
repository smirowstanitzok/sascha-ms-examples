// src/application/ports.ts
// Ports: interfaces the core needs from the outside
import type { Loan } from '../domain/loan.ts';

export interface LoanRepository {
  findById(loanId: string): Promise<Loan | undefined>;
  save(loan: Loan, expectedExtensions: number): Promise<void>;
}

export interface LoanEvents {
  loanExtended(loan: Loan): Promise<void>;
}

export interface Clock {
  today(): string;
}
