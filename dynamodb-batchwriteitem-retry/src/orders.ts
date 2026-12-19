// src/orders.ts
export interface Order {
  orderId: string;
  eventId: string;
  tickets: number;
  totalCents: number;
  updatedAt: string; // ISO 8601, set by the partner system
}

export function parseOrder(body: string): Order | undefined {
  try {
    const data = JSON.parse(body) as Partial<Order>;
    if (
      typeof data.orderId === 'string' && data.orderId.length > 0 &&
      typeof data.eventId === 'string' &&
      Number.isInteger(data.tickets) &&
      Number.isInteger(data.totalCents) &&
      typeof data.updatedAt === 'string' && !Number.isNaN(Date.parse(data.updatedAt))
    ) {
      return {
        orderId: data.orderId,
        eventId: data.eventId,
        tickets: data.tickets as number,
        totalCents: data.totalCents as number,
        updatedAt: data.updatedAt,
      };
    }
  } catch {
    // invalid JSON – handled by the caller
  }
  return undefined;
}

export interface OrderGroup {
  order: Order;
  messageIds: string[];
}

// One entry per orderId: the newest state wins, all message IDs are kept.
// BatchWriteItem rejects the whole batch if a key appears twice.
export function groupByOrderId(
  entries: { messageId: string; order: Order }[],
): OrderGroup[] {
  const groups = new Map<string, OrderGroup>();
  for (const { messageId, order } of entries) {
    const existing = groups.get(order.orderId);
    if (!existing) {
      groups.set(order.orderId, { order, messageIds: [messageId] });
      continue;
    }
    existing.messageIds.push(messageId);
    if (Date.parse(order.updatedAt) > Date.parse(existing.order.updatedAt)) {
      existing.order = order;
    }
  }
  return [...groups.values()];
}

export function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}
