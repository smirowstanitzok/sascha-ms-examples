// test/commands.ts
import { expect } from 'vitest';
import { fc } from '@fast-check/vitest';
import type { LendingDesk } from '../src/library.js';
import { type LibraryModel, holdsOf, limitReached, loansOf, queueOf, serveQueue, unheld } from './model.js';

// Public interface only, so both versions of the desk fit.
export type Desk = Pick<LendingDesk, 'addCopy' | 'borrow' | 'giveBack' | 'reserve' | 'loanCount' | 'unheldCount'>;
type LibraryCommand = fc.Command<LibraryModel, Desk>;

// After every step, model and real system must agree.
function expectSameState(m: LibraryModel, real: Desk, member: string, isbn: string): void {
  expect(real.loanCount(member)).toBe(loansOf(m, member).length);
  expect(real.unheldCount(isbn)).toBe(unheld(m, isbn));
}

export class AddCopy implements LibraryCommand {
  constructor(readonly isbn: string) {}
  check = () => true;
  run(m: LibraryModel, real: Desk): void {
    real.addCopy(this.isbn);
    m.shelf[this.isbn] = (m.shelf[this.isbn] ?? 0) + 1;
    serveQueue(m, this.isbn);
    expect(real.unheldCount(this.isbn)).toBe(unheld(m, this.isbn));
  }
  toString = () => `addCopy(${this.isbn})`;
}

export class Borrow implements LibraryCommand {
  constructor(readonly member: string, readonly isbn: string) {}
  check = () => true;
  run(m: LibraryModel, real: Desk): void {
    const result = real.borrow(this.member, this.isbn);
    const holds = holdsOf(m, this.isbn);

    if (limitReached(m, this.member)) {
      expect(result).toBe('limit-reached');
    } else if (holds.includes(this.member)) {
      expect(result).toBe('ok');
      const holdIndex = holds.indexOf(this.member);
      m.holds[this.isbn] = holds.filter((_, i) => i !== holdIndex);
      this.takeCopy(m);
    } else if (unheld(m, this.isbn) > 0) {
      expect(result).toBe('ok');
      this.takeCopy(m);
    } else {
      expect(result).toBe(holds.length > 0 ? 'held-for-other' : 'none-available');
    }
    expectSameState(m, real, this.member, this.isbn);
  }
  private takeCopy(m: LibraryModel): void {
    m.shelf[this.isbn] = (m.shelf[this.isbn] ?? 0) - 1;
    m.loans[this.member] = [...loansOf(m, this.member), this.isbn];
  }
  toString = () => `borrow(${this.member}, ${this.isbn})`;
}

export class GiveBack implements LibraryCommand {
  constructor(readonly member: string, readonly isbn: string) {}
  check = () => true;
  run(m: LibraryModel, real: Desk): void {
    const result = real.giveBack(this.member, this.isbn);
    const loans = loansOf(m, this.member);
    const index = loans.indexOf(this.isbn);

    if (index < 0) {
      expect(result).toBe('not-borrowed');
    } else {
      expect(result).toBe('ok');
      m.loans[this.member] = loans.filter((_, i) => i !== index);
      m.shelf[this.isbn] = (m.shelf[this.isbn] ?? 0) + 1;
      serveQueue(m, this.isbn);
    }
    expectSameState(m, real, this.member, this.isbn);
  }
  toString = () => `giveBack(${this.member}, ${this.isbn})`;
}

export class Reserve implements LibraryCommand {
  constructor(readonly member: string, readonly isbn: string) {}
  check = () => true;
  run(m: LibraryModel, real: Desk): void {
    const result = real.reserve(this.member, this.isbn);

    if (unheld(m, this.isbn) > 0) {
      expect(result).toBe('not-needed');
    } else if (queueOf(m, this.isbn).includes(this.member)) {
      expect(result).toBe('already-queued');
    } else {
      expect(result).toBe('queued');
      m.queue[this.isbn] = [...queueOf(m, this.isbn), this.member];
    }
    expectSameState(m, real, this.member, this.isbn);
  }
  toString = () => `reserve(${this.member}, ${this.isbn})`;
}

// Small value ranges, so members and books meet often.
const member = fc.constantFrom('anna', 'ben', 'cem');
const isbn = fc.constantFrom('978-1', '978-2');

export const libraryCommands = [
  isbn.map((i) => new AddCopy(i)),
  fc.tuple(member, isbn).map(([m, i]) => new Borrow(m, i)),
  fc.tuple(member, isbn).map(([m, i]) => new GiveBack(m, i)),
  fc.tuple(member, isbn).map(([m, i]) => new Reserve(m, i)),
];
