// src/order-placed.ts
// Contract for the bookstore's "OrderPlaced" event. Versions 1 and 2 live
// side by side; consumers work internally with the latest shape only.
import { z } from "zod";

export const EVENT_SOURCE = "bookstore.orders";
export const DETAIL_TYPE = "OrderPlaced";
export const CURRENT_VERSION = 2;

const OrderItem = z.object({
  isbn: z.string().min(10).max(17),
  quantity: z.number().int().positive(),
});

// Version 1: how the event was originally published.
// Many old events carry no version field at all, more on that below.
export const OrderPlacedV1 = z.object({
  schemaVersion: z.literal(1),
  orderId: z.string(),
  customerId: z.string(),
  totalCents: z.number().int().nonnegative(),
  items: z.array(OrderItem).min(1),
});

// Version 2: customer as an object, amount with currency. This is a breaking
// change because two fields that consumers read disappear.
export const OrderPlacedV2 = z.object({
  schemaVersion: z.literal(2),
  orderId: z.string(),
  customer: z.object({
    id: z.string(),
    loyaltyTier: z.enum(["none", "silver", "gold"]).optional(),
  }),
  total: z.object({
    amountCents: z.number().int().nonnegative(),
    currency: z.enum(["EUR", "CHF"]),
  }),
  items: z.array(OrderItem).min(1),
});

export type OrderPlacedV1 = z.output<typeof OrderPlacedV1>;
export type OrderPlacedV2 = z.output<typeof OrderPlacedV2>;
/** The shape the rest of the code works with. */
export type OrderPlaced = OrderPlacedV2;

// z.discriminatedUnion looks at schemaVersion first and then validates
// only the matching branch, so error messages refer to the right version.
const AnyVersion = z.discriminatedUnion("schemaVersion", [OrderPlacedV1, OrderPlacedV2]);

/** Lifts a version 1 event to version 2 (upcasting). */
export function upcastV1(v1: OrderPlacedV1): OrderPlacedV2 {
  return {
    schemaVersion: 2,
    orderId: v1.orderId,
    customer: { id: v1.customerId },
    // Version 1 only knew euros. This assumption lives here and nowhere else.
    total: { amountCents: v1.totalCents, currency: "EUR" },
    items: v1.items,
  };
}

function withDefaultVersion(detail: unknown): unknown {
  // Events from before versioning was introduced have no schemaVersion.
  // They count as version 1.
  if (detail !== null && typeof detail === "object" && !("schemaVersion" in detail)) {
    return { ...detail, schemaVersion: 1 };
  }
  return detail;
}

export class UnsupportedEventError extends Error {
  constructor(message: string, readonly issues: unknown) {
    super(message);
    this.name = "UnsupportedEventError";
  }
}

/**
 * Reads the detail of an OrderPlaced event in any known version and
 * always returns the current shape. Unknown versions and broken data
 * cause a clear error instead of silent gaps.
 */
export function readOrderPlaced(detail: unknown): OrderPlaced {
  const result = AnyVersion.safeParse(withDefaultVersion(detail));
  if (!result.success) {
    throw new UnsupportedEventError(
      `Cannot read OrderPlaced: ${z.prettifyError(result.error)}`,
      result.error.issues,
    );
  }
  const event = result.data;
  switch (event.schemaVersion) {
    case 1:
      return upcastV1(event);
    case 2:
      return event;
    default: {
      // Once a version 3 joins the union, the compiler reports an error here.
      const unreachable: never = event;
      throw new UnsupportedEventError("Unknown version", unreachable);
    }
  }
}

/** Full EventBridge event, as stored in the schema registry. */
export const OrderPlacedEnvelope = z.object({
  source: z.literal(EVENT_SOURCE),
  "detail-type": z.literal(DETAIL_TYPE),
  detail: OrderPlacedV2,
});
