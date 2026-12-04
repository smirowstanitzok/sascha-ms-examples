// src/parse-event.ts
import type { OrderEvent } from "./order-machine.js";

// Validates the request body at the system boundary before it reaches the machine.
export function parseEvent(input: unknown): OrderEvent | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const body = input as Record<string, unknown>;
  const text = (key: string) =>
    typeof body[key] === "string" && body[key] !== "" ? (body[key] as string) : undefined;

  switch (body.type) {
    case "CONFIRM": {
      const pickupAt = text("pickupAt");
      return pickupAt && !Number.isNaN(Date.parse(pickupAt)) ? { type: "CONFIRM", pickupAt } : undefined;
    }
    case "CANCEL": {
      const reason = text("reason");
      return reason ? { type: "CANCEL", reason } : undefined;
    }
    case "START_BAKING":
    case "MARK_READY":
    case "PICK_UP":
    case "EXPIRE":
      return { type: body.type };
    default:
      return undefined;
  }
}
