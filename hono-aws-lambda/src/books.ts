// src/books.ts
export type Genre = 'novel' | 'nonfiction' | 'comic';

export type Book = {
  id: string;
  title: string;
  genre: Genre;
  available: boolean;
};

// Demo data kept in memory. In production this would live in DynamoDB.
const books = new Map<string, Book>([
  ['bk-101', { id: 'bk-101', title: 'The Lighthouse in the Fog', genre: 'novel', available: true }],
  ['bk-102', { id: 'bk-102', title: 'Gardening on the Balcony', genre: 'nonfiction', available: true }],
  ['bk-103', { id: 'bk-103', title: 'Captain Kraken', genre: 'comic', available: false }],
]);

export function listBooks(genre?: Genre): Book[] {
  const all = [...books.values()];
  return genre ? all.filter((b) => b.genre === genre) : all;
}

export function findBook(id: string): Book | undefined {
  return books.get(id);
}

export function lendBook(id: string): Book | undefined {
  const book = books.get(id);
  if (!book || !book.available) return undefined;
  const lent = { ...book, available: false };
  books.set(id, lent);
  return lent;
}
