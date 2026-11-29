// src/order-flow.ts
import { okAsync, type ResultAsync } from 'neverthrow';
import { loadBook, saveOrder } from './catalog.ts';
import type { OrderError } from './errors.ts';
import { applyCoupon, checkStock } from './pricing.ts';
import type { BookRepository, Order } from './types.ts';
import { parseOrderRequest } from './validate.ts';

export type Deps = {
  repo: BookRepository;
  newId: () => string;
};

export function placeOrder(deps: Deps, body: string | undefined): ResultAsync<Order, OrderError> {
  return okAsync(body)
    .andThen(parseOrderRequest)
    .andThen((request) =>
      loadBook(deps.repo, request.isbn)
        .andThen((book) => checkStock(book, request.quantity))
        .andThen((book) => applyCoupon(book.priceCents * request.quantity, request.couponCode))
        .map(
          (totalCents): Order => ({
            orderId: deps.newId(),
            isbn: request.isbn,
            quantity: request.quantity,
            totalCents,
          }),
        ),
    )
    .andThen((order) => saveOrder(deps.repo, order));
}
