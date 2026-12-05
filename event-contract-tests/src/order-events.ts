// src/order-events.ts
// The producer: builds the “OrderPlaced” event for the bookshop.
export interface OrderLine {
  isbn: string;
  title: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  orderId: string;
  customerId: string;
  customerEmail: string;
  lines: OrderLine[];
  shippingAddress: {
    name: string;
    street: string;
    postalCode: string;
    city: string;
    country: string;
  };
  giftWrap?: boolean;
}

export interface OrderPlacedDetail {
  schemaVersion: 1;
  orderId: string;
  placedAt: string;
  customer: { customerId: string; email: string };
  items: OrderLine[];
  totalCents: number;
  currency: "EUR";
  shippingAddress: Order["shippingAddress"];
  giftWrap: boolean;
}

export const ORDER_EVENT_SOURCE = "buchladen.orders";
export const ORDER_PLACED = "OrderPlaced";

export function buildOrderPlacedDetail(order: Order, now: Date = new Date()): OrderPlacedDetail {
  const totalCents = order.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitPriceCents,
    0,
  );
  return {
    schemaVersion: 1,
    orderId: order.orderId,
    placedAt: now.toISOString(),
    customer: { customerId: order.customerId, email: order.customerEmail },
    items: order.lines,
    totalCents,
    currency: "EUR",
    shippingAddress: order.shippingAddress,
    giftWrap: order.giftWrap ?? false,
  };
}
