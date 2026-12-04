// src/apply-event.ts
import { transition, type OrderEvent, type OrderState } from "./order-machine.js";
import { VersionConflictError, type OrderStore } from "./order-store.js";

export type ApplyResult =
  | { ok: true; state: OrderState; version: number }
  | { ok: false; error: "NOT_FOUND" | "INVALID_TRANSITION" | "CONFLICT"; message: string };

export async function applyEvent(
  store: OrderStore,
  orderId: string,
  event: OrderEvent,
  maxAttempts = 3,
): Promise<ApplyResult> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const current = await store.get(orderId);
    if (!current) return { ok: false, error: "NOT_FOUND", message: `Order ${orderId} not found` };

    // Check again on every attempt: after a conflict the transition may no longer be allowed.
    const result = transition(current.state, event);
    if (!result.ok) {
      return {
        ok: false,
        error: "INVALID_TRANSITION",
        message: `${result.event} is not allowed in status ${result.from}`,
      };
    }

    try {
      await store.save(result.state, current.version);
      return { ok: true, state: result.state, version: current.version + 1 };
    } catch (err) {
      if (!(err instanceof VersionConflictError)) throw err;
      // Someone was faster: read again and retry.
    }
  }
  return { ok: false, error: "CONFLICT", message: `Order ${orderId} is busy, please retry` };
}
