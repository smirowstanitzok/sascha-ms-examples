// src/catalog.ts
import { errAsync, okAsync, ResultAsync } from 'neverthrow';
import { dbError, type BookNotFound, type DatabaseUnavailable } from './errors.ts';
import type { Book, BookRepository, Order } from './types.ts';

export function loadBook(
  repo: BookRepository,
  isbn: string,
): ResultAsync<Book, BookNotFound | DatabaseUnavailable> {
  // fromPromise catches a rejected promise and turns it into an Err
  return ResultAsync.fromPromise(repo.findByIsbn(isbn), dbError).andThen((book) =>
    book ? okAsync(book) : errAsync({ kind: 'BookNotFound' as const, isbn }),
  );
}

export function saveOrder(
  repo: BookRepository,
  order: Order,
): ResultAsync<Order, DatabaseUnavailable> {
  return ResultAsync.fromPromise(repo.saveOrder(order), dbError).map(() => order);
}
