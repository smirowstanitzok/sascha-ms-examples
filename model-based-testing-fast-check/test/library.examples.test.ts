// test/library.examples.test.ts
import { describe, expect, it } from 'vitest';
import { LendingDesk } from '../src/library.js';

// The shrunk counterexamples stay as readable regression tests.
describe('LendingDesk – bugs found', () => {
  it('puts a new copy on hold for the queue', () => {
    const desk = new LendingDesk();
    expect(desk.reserve('anna', '978-1')).toBe('queued');
    desk.addCopy('978-1');
    expect(desk.borrow('ben', '978-1')).toBe('held-for-other');
    expect(desk.borrow('anna', '978-1')).toBe('ok');
  });

  it('counts two copies of the same title as two loans', () => {
    const desk = new LendingDesk();
    desk.addCopy('978-1');
    desk.addCopy('978-1');
    desk.borrow('anna', '978-1');
    desk.borrow('anna', '978-1');
    expect(desk.loanCount('anna')).toBe(2);
  });
});
