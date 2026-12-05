// src/publish-order-placed.ts
// Lambda handler: accepts an order and publishes the event on the bus.
import { EventBridgeClient, PutEventsCommand } from "@aws-sdk/client-eventbridge";
import { buildOrderPlacedDetail, ORDER_EVENT_SOURCE, ORDER_PLACED, type Order } from "./order-events.js";

const client = new EventBridgeClient({});

export async function handler(order: Order): Promise<{ orderId: string }> {
  const detail = buildOrderPlacedDetail(order);
  const result = await client.send(
    new PutEventsCommand({
      Entries: [
        {
          EventBusName: process.env.EVENT_BUS_NAME,
          Source: ORDER_EVENT_SOURCE,
          DetailType: ORDER_PLACED,
          Detail: JSON.stringify(detail),
        },
      ],
    }),
  );
  if (result.FailedEntryCount) {
    throw new Error(`Could not publish event: ${result.Entries?.[0]?.ErrorMessage}`);
  }
  return { orderId: detail.orderId };
}
