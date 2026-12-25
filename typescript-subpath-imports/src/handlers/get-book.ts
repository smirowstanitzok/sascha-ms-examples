// src/handlers/get-book.ts
import { config } from '#config';
import { type Book, formatPrice } from '#domain/book';
import { log } from '#lib/logger';

const catalog: Record<string, Book> = {
  '9783000000001': { isbn: '9783000000001', title: 'Serverless for Booksellers', priceCents: 2490 },
};

interface BookEvent {
  pathParameters?: { isbn?: string };
}

export async function handler(event: BookEvent) {
  const isbn = event.pathParameters?.isbn ?? '';
  const book = catalog[isbn];
  log('get-book', { isbn, table: config.tableName });

  if (!book) {
    return { statusCode: 404, body: JSON.stringify({ message: 'Book not found' }) };
  }
  return {
    statusCode: 200,
    body: JSON.stringify({ ...book, price: formatPrice(book, config.currency) }),
  };
}
