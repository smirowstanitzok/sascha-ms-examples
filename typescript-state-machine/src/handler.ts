// src/handler.ts
import { randomUUID } from "node:crypto";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { applyEvent } from "./apply-event.js";
import { allowedEvents, type OrderState } from "./order-machine.js";
import { DynamoOrderStore } from "./order-store.js";
import { parseEvent } from "./parse-event.js";

const store = new DynamoOrderStore(process.env.ORDERS_TABLE ?? "");

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const readBody = (event: APIGatewayProxyEventV2): unknown => {
  try {
    return JSON.parse(event.body ?? "{}");
  } catch {
    return undefined;
  }
};

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const orderId = event.pathParameters?.orderId;

  switch (event.routeKey) {
    case "POST /orders": {
      const body = readBody(event) as { items?: unknown } | undefined;
      const items = body?.items;
      if (!Array.isArray(items) || items.length === 0 || !items.every((i) => typeof i === "string")) {
        return json(400, { error: "items must be a non-empty list of strings" });
      }
      const state: OrderState = {
        orderId: randomUUID(),
        items,
        placedAt: new Date().toISOString(),
        status: "placed",
      };
      await store.create(state);
      return json(201, { ...state, version: 1, allowedEvents: allowedEvents(state.status) });
    }

    case "GET /orders/{orderId}": {
      const found = orderId ? await store.get(orderId) : undefined;
      if (!found) return json(404, { error: "order not found" });
      return json(200, { ...found.state, version: found.version, allowedEvents: allowedEvents(found.state.status) });
    }

    case "POST /orders/{orderId}/events": {
      const orderEvent = parseEvent(readBody(event));
      if (!orderId || !orderEvent) return json(400, { error: "invalid event" });

      const result = await applyEvent(store, orderId, orderEvent);
      if (result.ok) {
        return json(200, { ...result.state, version: result.version, allowedEvents: allowedEvents(result.state.status) });
      }
      const status = result.error === "NOT_FOUND" ? 404 : 409;
      return json(status, { error: result.error, message: result.message });
    }

    default:
      return json(404, { error: "route not found" });
  }
}
