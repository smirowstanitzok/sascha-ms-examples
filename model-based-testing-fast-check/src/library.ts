// src/library.ts
export type BorrowResult = 'ok' | 'none-available' | 'limit-reached' | 'held-for-other';
export type GiveBackResult = 'ok' | 'not-borrowed';
export type ReserveResult = 'queued' | 'not-needed' | 'already-queued';

export const LOAN_LIMIT = 3;

// Lending desk of a fictional city library (fixed version).
export class LendingDesk {
  // Copies on the shelf, including those on hold
  private readonly onShelf = new Map<string, number>();
  private readonly loans = new Map<string, string[]>();
  private readonly queues = new Map<string, string[]>();
  private readonly holds = new Map<string, string[]>();

  addCopy(isbn: string): void {
    this.onShelf.set(isbn, this.shelfCount(isbn) + 1);
    this.serveQueue(isbn);
  }

  borrow(member: string, isbn: string): BorrowResult {
    const memberLoans = this.loans.get(member) ?? [];
    if (memberLoans.length >= LOAN_LIMIT) return 'limit-reached';

    const holds = this.holds.get(isbn) ?? [];
    const holdIndex = holds.indexOf(member);
    if (holdIndex >= 0) {
      holds.splice(holdIndex, 1);
    } else if (this.unheldCount(isbn) <= 0) {
      return holds.length > 0 ? 'held-for-other' : 'none-available';
    }

    this.onShelf.set(isbn, this.shelfCount(isbn) - 1);
    this.loans.set(member, [...memberLoans, isbn]);
    return 'ok';
  }

  giveBack(member: string, isbn: string): GiveBackResult {
    const memberLoans = this.loans.get(member) ?? [];
    const index = memberLoans.indexOf(isbn);
    if (index < 0) return 'not-borrowed';
    this.loans.set(member, memberLoans.filter((_, i) => i !== index));
    this.onShelf.set(isbn, this.shelfCount(isbn) + 1);
    this.serveQueue(isbn);
    return 'ok';
  }

  reserve(member: string, isbn: string): ReserveResult {
    if (this.unheldCount(isbn) > 0) return 'not-needed';
    const queue = this.queues.get(isbn) ?? [];
    if (queue.includes(member)) return 'already-queued';
    queue.push(member);
    this.queues.set(isbn, queue);
    return 'queued';
  }

  loanCount(member: string): number {
    return this.loans.get(member)?.length ?? 0;
  }

  unheldCount(isbn: string): number {
    return this.shelfCount(isbn) - (this.holds.get(isbn)?.length ?? 0);
  }

  private shelfCount(isbn: string): number {
    return this.onShelf.get(isbn) ?? 0;
  }

  // A free copy goes to the first person in the queue.
  private serveQueue(isbn: string): void {
    const queue = this.queues.get(isbn) ?? [];
    if (queue.length === 0 || this.unheldCount(isbn) <= 0) return;
    const next = queue.shift()!;
    this.holds.set(isbn, [...(this.holds.get(isbn) ?? []), next]);
  }
}
