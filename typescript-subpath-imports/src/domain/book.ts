// src/domain/book.ts
export interface Book {
  isbn: string;
  title: string;
  priceCents: number;
}

export function formatPrice(book: Book, currency: string): string {
  const amount = (book.priceCents / 100).toFixed(2).replace('.', ',');
  return `${amount} ${currency}`;
}
