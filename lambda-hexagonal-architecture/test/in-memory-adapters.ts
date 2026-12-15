// test/in-memory-adapters.ts
// Test adapters: fulfil the same ports, just in memory
import type { Loan } from '../src/domain/loan.ts';
import type { Clock, LoanEvents, LoanRepository } from '../src/application/ports.ts';

export class InMemoryLoanRepository implements LoanRepository {
  readonly items = new Map<string, Loan>();

  async findById(loanId: string): Promise<Loan | undefined> {
    return this.items.get(loanId);
  }

  async save(loan: Loan, expectedExtensions: number): Promise<void> {
    const current = this.items.get(loan.loanId);
    if (current && current.extensions !== expectedExtensions) {
      throw new Error('changed concurrently');
    }
    this.items.set(loan.loanId, loan);
  }
}

export class RecordingLoanEvents implements LoanEvents {
  readonly published: Loan[] = [];
  async loanExtended(loan: Loan): Promise<void> {
    this.published.push(loan);
  }
}

export class FixedClock implements Clock {
  constructor(private readonly date: string) {}
  today(): string {
    return this.date;
  }
}
