// test/model.ts
import { LOAN_LIMIT } from '../src/library.js';

// The model: as simple as possible, arrays instead of counters.
export type LibraryModel = {
  shelf: Record<string, number>; // copies on the shelf
  loans: Record<string, string[]>; // member -> borrowed ISBNs
  queue: Record<string, string[]>; // ISBN -> queue
  holds: Record<string, string[]>; // ISBN -> on hold for
};

export const emptyModel = (): LibraryModel => ({ shelf: {}, loans: {}, queue: {}, holds: {} });

export const loansOf = (m: Readonly<LibraryModel>, member: string) => m.loans[member] ?? [];
export const holdsOf = (m: Readonly<LibraryModel>, isbn: string) => m.holds[isbn] ?? [];
export const queueOf = (m: Readonly<LibraryModel>, isbn: string) => m.queue[isbn] ?? [];
export const unheld = (m: Readonly<LibraryModel>, isbn: string) => (m.shelf[isbn] ?? 0) - holdsOf(m, isbn).length;
export const limitReached = (m: Readonly<LibraryModel>, member: string) => loansOf(m, member).length >= LOAN_LIMIT;

// If a free copy is on the shelf, the first person in the queue gets it.
export function serveQueue(m: LibraryModel, isbn: string): void {
  if (queueOf(m, isbn).length > 0 && unheld(m, isbn) > 0) {
    const [next, ...rest] = queueOf(m, isbn);
    m.queue[isbn] = rest;
    m.holds[isbn] = [...holdsOf(m, isbn), next!];
  }
}
