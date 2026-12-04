// src/order-machine.ts
// State machine for bakery pre-orders – no library.

type OrderBase = { orderId: string; items: string[]; placedAt: string };

// 1. States: each status carries exactly the fields it needs.
export type OrderState =
  | (OrderBase & { status: "placed" })
  | (OrderBase & { status: "confirmed"; pickupAt: string })
  | (OrderBase & { status: "baking"; pickupAt: string })
  | (OrderBase & { status: "ready"; pickupAt: string; readyAt: string })
  | (OrderBase & { status: "pickedUp"; pickedUpAt: string })
  | (OrderBase & { status: "cancelled"; reason: string; cancelledAt: string })
  | (OrderBase & { status: "noShow"; expiredAt: string });

// 2. Events: what can happen from the outside.
export type OrderEvent =
  | { type: "CONFIRM"; pickupAt: string }
  | { type: "START_BAKING" }
  | { type: "MARK_READY" }
  | { type: "PICK_UP" }
  | { type: "CANCEL"; reason: string }
  | { type: "EXPIRE" };

export type OrderStatus = OrderState["status"];
export type OrderEventType = OrderEvent["type"];
type StateOf<S extends OrderStatus> = Extract<OrderState, { status: S }>;
type EventOf<E extends OrderEventType> = Extract<OrderEvent, { type: E }>;

// 3. The type of the transition table: the allowed events per status.
type TransitionTable = {
  [S in OrderStatus]: {
    [E in OrderEventType]?: (
      state: StateOf<S>,
      event: EventOf<E>,
      now: string,
    ) => OrderState;
  };
};

const base = (s: OrderState): OrderBase => ({
  orderId: s.orderId,
  items: s.items,
  placedAt: s.placedAt,
});

// 4. The transition table itself – the only place with business logic.
export const transitions = {
  placed: {
    CONFIRM: (s, e) => ({ ...base(s), status: "confirmed", pickupAt: e.pickupAt }),
    CANCEL: (s, e, now) => ({ ...base(s), status: "cancelled", reason: e.reason, cancelledAt: now }),
  },
  confirmed: {
    START_BAKING: (s) => ({ ...base(s), status: "baking", pickupAt: s.pickupAt }),
    CANCEL: (s, e, now) => ({ ...base(s), status: "cancelled", reason: e.reason, cancelledAt: now }),
  },
  baking: {
    MARK_READY: (s, _e, now) => ({ ...base(s), status: "ready", pickupAt: s.pickupAt, readyAt: now }),
  },
  ready: {
    PICK_UP: (s, _e, now) => ({ ...base(s), status: "pickedUp", pickedUpAt: now }),
    EXPIRE: (s, _e, now) => ({ ...base(s), status: "noShow", expiredAt: now }),
  },
  pickedUp: {},
  cancelled: {},
  noShow: {},
} satisfies TransitionTable;

export type TransitionResult =
  | { ok: true; state: OrderState }
  | { ok: false; error: "INVALID_TRANSITION"; from: OrderStatus; event: OrderEventType };

type AnyHandler = (state: OrderState, event: OrderEvent, now: string) => OrderState;

// 5. The engine: looks up whether the transition is allowed and runs it.
export function transition(
  state: OrderState,
  event: OrderEvent,
  now: string = new Date().toISOString(),
): TransitionResult {
  const row: Partial<Record<OrderEventType, unknown>> = transitions[state.status];
  // The only cast: the table guarantees that status and event match.
  const handler = row[event.type] as AnyHandler | undefined;
  if (!handler) {
    return { ok: false, error: "INVALID_TRANSITION", from: state.status, event: event.type };
  }
  return { ok: true, state: handler(state, event, now) };
}

export function allowedEvents(status: OrderStatus): OrderEventType[] {
  return Object.keys(transitions[status]) as OrderEventType[];
}

export function isFinal(status: OrderStatus): boolean {
  return allowedEvents(status).length === 0;
}

// 6. Bonus: the diagram is generated from the same table as the code.
export function toMermaid(): string {
  const lines = ["stateDiagram-v2", "  [*] --> placed"];
  for (const [from, row] of Object.entries(transitions)) {
    for (const eventType of Object.keys(row)) {
      const target = targetOf(from as OrderStatus, eventType as OrderEventType);
      lines.push(`  ${from} --> ${target}: ${eventType}`);
    }
    if (isFinal(from as OrderStatus)) lines.push(`  ${from} --> [*]`);
  }
  return lines.join("\n");
}

// Finds the target status by running the transition with sample data.
function targetOf(from: OrderStatus, eventType: OrderEventType): OrderStatus {
  const sample = {
    orderId: "sample", items: [], placedAt: "", status: from,
    pickupAt: "", readyAt: "", pickedUpAt: "", reason: "", cancelledAt: "", expiredAt: "",
  } as OrderState;
  const event = { type: eventType, pickupAt: "", reason: "" } as OrderEvent;
  const result = transition(sample, event, "");
  return result.ok ? result.state.status : from;
}
