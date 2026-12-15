// test/extend-loan.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtendLoanUseCase, LoanNotFound } from '../src/application/extend-loan.ts';
import { ExtensionRefused, type Loan } from '../src/domain/loan.ts';
import { FixedClock, InMemoryLoanRepository, RecordingLoanEvents } from './in-memory-adapters.ts';

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  loanId: 'L-100',
  memberId: 'M-7',
  bookTitle: 'The Hobbit',
  dueDate: '2026-12-20',
  extensions: 0,
  reservedByOthers: false,
  ...overrides,
});

const setup = (existing: Loan, today = '2026-12-15') => {
  const repo = new InMemoryLoanRepository();
  repo.items.set(existing.loanId, existing);
  const events = new RecordingLoanEvents();
  const useCase = new ExtendLoanUseCase(repo, events, new FixedClock(today));
  return { repo, events, useCase };
};

test('extends by 14 days and publishes the event', async () => {
  const { repo, events, useCase } = setup(loan());
  const result = await useCase.execute({ loanId: 'L-100', memberId: 'M-7' });

  assert.equal(result.dueDate, '2027-01-03');
  assert.equal(result.extensions, 1);
  assert.equal(repo.items.get('L-100')?.dueDate, '2027-01-03');
  assert.equal(events.published.length, 1);
});

test('refuses the third extension', async () => {
  const { events, useCase } = setup(loan({ extensions: 2 }));
  await assert.rejects(
    useCase.execute({ loanId: 'L-100', memberId: 'M-7' }),
    (err: unknown) => err instanceof ExtensionRefused && err.reason === 'LIMIT_REACHED',
  );
  assert.equal(events.published.length, 0);
});

test('refuses when someone else has reserved the book', async () => {
  const { useCase } = setup(loan({ reservedByOthers: true }));
  await assert.rejects(useCase.execute({ loanId: 'L-100', memberId: 'M-7' }), /RESERVED/);
});

test('refuses overdue loans', async () => {
  const { useCase } = setup(loan(), '2026-12-21');
  await assert.rejects(useCase.execute({ loanId: 'L-100', memberId: 'M-7' }), /OVERDUE/);
});

test('loans of other members cannot be extended', async () => {
  const { useCase } = setup(loan());
  await assert.rejects(useCase.execute({ loanId: 'L-100', memberId: 'M-8' }), /NOT_OWNER/);
});

test('unknown loan results in LoanNotFound', async () => {
  const { useCase } = setup(loan());
  await assert.rejects(
    useCase.execute({ loanId: 'L-999', memberId: 'M-7' }),
    (err: unknown) => err instanceof LoanNotFound,
  );
});
