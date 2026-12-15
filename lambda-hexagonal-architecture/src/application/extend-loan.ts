// src/application/extend-loan.ts
// Driving port or use case: "extend loan"
import { extendLoan, type Loan } from '../domain/loan.ts';
import type { Clock, LoanEvents, LoanRepository } from './ports.ts';

export class LoanNotFound extends Error {
  constructor(loanId: string) {
    super(`Loan ${loanId} not found`);
    this.name = 'LoanNotFound';
  }
}

export interface ExtendLoanCommand {
  loanId: string;
  memberId: string;
}

export class ExtendLoanUseCase {
  constructor(
    private readonly loans: LoanRepository,
    private readonly events: LoanEvents,
    private readonly clock: Clock,
  ) {}

  async execute(cmd: ExtendLoanCommand): Promise<Loan> {
    const loan = await this.loans.findById(cmd.loanId);
    if (!loan) throw new LoanNotFound(cmd.loanId);

    const extended = extendLoan(loan, cmd.memberId, this.clock.today());

    await this.loans.save(extended, loan.extensions);
    await this.events.loanExtended(extended);
    return extended;
  }
}
