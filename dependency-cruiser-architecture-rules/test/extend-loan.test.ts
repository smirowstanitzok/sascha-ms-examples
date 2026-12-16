// test/extend-loan.test.ts
// Fast tests without AWS: the use case with in-memory adapters
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Loan } from '../src/domain/loan.ts';
import { ExtendLoanUseCase } from '../src/application/extend-loan.ts';
import type { LoanEvents, LoanRepository } from '../src/application/ports.ts';

const loan: Loan = { loanId: 'L1', memberId: 'M7', dueDate: '2026-12-29', extensions: 0, reservedByOthers: false };

function setup() {
  const store = new Map<string, Loan>([[loan.loanId, loan]]);
  const sent: Loan[] = [];
  const repo: LoanRepository = {
    findById: async (id) => store.get(id),
    save: async (l) => void store.set(l.loanId, l),
  };
  const events: LoanEvents = { loanExtended: async (l) => void sent.push(l) };
  const useCase = new ExtendLoanUseCase(repo, events, { today: () => '2026-12-16' });
  return { useCase, sent };
}

test('extends by 14 days and publishes the event', async () => {
  const { useCase, sent } = setup();
  const result = await useCase.execute({ loanId: 'L1', memberId: 'M7' });
  assert.equal(result.dueDate, '2027-01-12');
  assert.equal(sent.length, 1);
});

test('refuses loans of other members', async () => {
  const { useCase } = setup();
  await assert.rejects(useCase.execute({ loanId: 'L1', memberId: 'M8' }), /NOT_OWNER/);
});
