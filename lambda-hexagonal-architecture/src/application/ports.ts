// src/application/ports.ts
// Ports: interfaces the core needs. The wiring decides who fulfils them.
import type { Loan } from '../domain/loan.ts';

// Driven port: storage for loans
export interface LoanRepository {
  findById(loanId: string): Promise<Loan | undefined>;
  // Saves only if the state is still the expected one (protects against concurrent changes)
  save(loan: Loan, expectedExtensions: number): Promise<void>;
}

// Driven port: who should hear about the extension?
export interface LoanEvents {
  loanExtended(loan: Loan): Promise<void>;
}

// Driven port: the clock. Keeps tests independent of the real date.
export interface Clock {
  today(): string;
}
