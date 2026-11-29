// examples/safe-try.ts
import { safeTry, type ResultAsync } from 'neverthrow';
import { loadBook, saveOrder } from '../src/catalog.ts';
import type { OrderError } from '../src/errors.ts';
import type { Deps } from '../src/order-flow.ts';
import { applyCoupon, checkStock } from '../src/pricing.ts';
import type { Order } from '../src/types.ts';
import { parseOrderRequest } from '../src/validate.ts';

// Same flow as placeOrder, but written linearly:
// yield* unwraps an Ok or ends the block with the Err.
export function placeOrderLinear(deps: Deps, body: string | undefined): ResultAsync<Order, OrderError> {
  return safeTry(async function* () {
    const request = yield* parseOrderRequest(body);
    const book = yield* loadBook(deps.repo, request.isbn);
    yield* checkStock(book, request.quantity);
    const totalCents = yield* applyCoupon(book.priceCents * request.quantity, request.couponCode);

    const order: Order = {
      orderId: deps.newId(),
      isbn: request.isbn,
      quantity: request.quantity,
      totalCents,
    };
    return saveOrder(deps.repo, order);
  });
}
