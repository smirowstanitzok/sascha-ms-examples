// test/library.async.test.ts
import { expect } from 'vitest';
import { fc, test } from '@fast-check/vitest';
import { LOAN_LIMIT, LendingDesk } from '../src/library.js';
import { type LibraryModel, emptyModel, loansOf, unheld } from './model.js';

// Stand-in for a system behind HTTP or DynamoDB: every method is async.
class RemoteDesk {
  private readonly desk = new LendingDesk();
  async addCopy(isbn: string) { this.desk.addCopy(isbn); }
  async borrow(member: string, isbn: string) { return this.desk.borrow(member, isbn); }
  async loanCount(member: string) { return this.desk.loanCount(member); }
}

type RemoteCommand = fc.AsyncCommand<LibraryModel, RemoteDesk>;

class AddCopyRemote implements RemoteCommand {
  constructor(readonly isbn: string) {}
  check = () => true;
  async run(m: LibraryModel, real: RemoteDesk): Promise<void> {
    await real.addCopy(this.isbn);
    m.shelf[this.isbn] = (m.shelf[this.isbn] ?? 0) + 1;
  }
  toString = () => `addCopy(${this.isbn})`;
}

class BorrowRemote implements RemoteCommand {
  constructor(readonly member: string, readonly isbn: string) {}
  // Only meaningful steps: a copy must be free.
  check = (m: Readonly<LibraryModel>) => unheld(m, this.isbn) > 0 && loansOf(m, this.member).length < LOAN_LIMIT;
  async run(m: LibraryModel, real: RemoteDesk): Promise<void> {
    expect(await real.borrow(this.member, this.isbn)).toBe('ok');
    m.shelf[this.isbn] = (m.shelf[this.isbn] ?? 0) - 1;
    m.loans[this.member] = [...loansOf(m, this.member), this.isbn];
    expect(await real.loanCount(this.member)).toBe(loansOf(m, this.member).length);
  }
  toString = () => `borrow(${this.member}, ${this.isbn})`;
}

const member = fc.constantFrom('anna', 'ben');
const isbn = fc.constantFrom('978-1', '978-2');

test.prop([
  fc.commands([
    isbn.map((i) => new AddCopyRemote(i)),
    fc.tuple(member, isbn).map(([m, i]) => new BorrowRemote(m, i)),
  ]),
])('async variant with asyncModelRun', async (cmds) => {
  await fc.asyncModelRun(() => ({ model: emptyModel(), real: new RemoteDesk() }), cmds);
});
