// src/shipping.ts
// Consumer: shipping reacts to OrderPlaced, whatever the version.
import type { EventBridgeEvent } from "aws-lambda";
import { readOrderPlaced, type OrderPlaced } from "./order-placed.js";

export interface ShippingTask {
  orderId: string;
  customerId: string;
  parcels: number;
  insured: boolean;
}

// Business logic only works with the current version. It knows nothing
// about old shapes; readOrderPlaced takes care of those.
export function planShipping(order: OrderPlaced): ShippingTask {
  const books = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return {
    orderId: order.orderId,
    customerId: order.customer.id,
    parcels: Math.ceil(books / 8), // at most 8 books per parcel
    insured: order.total.amountCents >= 10_000, // insured from 100 EUR or CHF
  };
}

export async function handler(
  event: EventBridgeEvent<"OrderPlaced", unknown>,
): Promise<ShippingTask> {
  const order = readOrderPlaced(event.detail);
  const task = planShipping(order);
  console.log(JSON.stringify({ msg: "Shipping planned", eventId: event.id, ...task }));
  return task;
}
