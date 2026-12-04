// src/publish-order.ts
// Producer: always publishes OrderPlaced in the current version.
import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import {
  CURRENT_VERSION,
  DETAIL_TYPE,
  EVENT_SOURCE,
  OrderPlacedV2,
  type OrderPlaced,
} from "./order-placed.js";

const client = new EventBridgeClient({});

export interface CheckoutInput {
  orderId: string;
  customerId: string;
  loyaltyTier?: "none" | "silver" | "gold";
  amountCents: number;
  currency: "EUR" | "CHF";
  items: { isbn: string; quantity: number }[];
}

export function buildOrderPlaced(input: CheckoutInput): OrderPlaced {
  // The producer validates its own output against the contract.
  // A typo shows up here instead of at the consumer.
  return OrderPlacedV2.parse({
    schemaVersion: CURRENT_VERSION,
    orderId: input.orderId,
    customer: { id: input.customerId, loyaltyTier: input.loyaltyTier },
    total: { amountCents: input.amountCents, currency: input.currency },
    items: input.items,
  });
}

export async function handler(input: CheckoutInput): Promise<{ eventId: string }> {
  const detail = buildOrderPlaced(input);
  const response = await client.send(
    new PutEventsCommand({
      Entries: [
        {
          EventBusName: process.env.EVENT_BUS_NAME,
          Source: EVENT_SOURCE,
          DetailType: DETAIL_TYPE,
          Detail: JSON.stringify(detail),
        },
      ],
    }),
  );
  // PutEvents reports partial failures in the result, not as an exception.
  const entry = response.Entries?.[0];
  if ((response.FailedEntryCount ?? 0) > 0 || !entry?.EventId) {
    throw new Error(`PutEvents failed: ${entry?.ErrorCode} ${entry?.ErrorMessage}`);
  }
  return { eventId: entry.EventId };
}
