// test/consumer-contracts.test.ts
// Producer side: does every event we build satisfy all consumer contracts?
import { describe, expect, it } from "vitest";
import { buildOrderPlacedDetail, type Order } from "../src/order-events.js";
import { describeErrors, loadContracts } from "./contracts.js";

const baseOrder: Order = {
  orderId: "ord-2001",
  customerId: "cus-1",
  customerEmail: "leser@example.org",
  lines: [{ isbn: "9783000000017", title: "Cooking in a Hurry", quantity: 1, unitPriceCents: 2400 }],
  shippingAddress: {
    name: "Mia Muster",
    street: "Lindenweg 3",
    postalCode: "20095",
    city: "Hamburg",
    country: "DE",
  },
};

// Scenarios the producer can actually produce.
const scenarios: Record<string, Order> = {
  "simple order": baseOrder,
  "gift wrap": { ...baseOrder, giftWrap: true },
  "several books": {
    ...baseOrder,
    lines: [
      { isbn: "9783000000024", title: "Backyard Gardening", quantity: 2, unitPriceCents: 1800 },
      { isbn: "9783000000031", title: "Murder by the Canal", quantity: 1, unitPriceCents: 1200 },
    ],
  },
};

const contracts = loadContracts();

describe("OrderPlaced satisfies the consumer contracts", () => {
  it("finds at least one contract", () => {
    expect(contracts.length).toBeGreaterThan(0);
  });

  for (const contract of contracts) {
    for (const [scenario, order] of Object.entries(scenarios)) {
      it(`${contract.consumer}: ${scenario}`, () => {
        const detail = buildOrderPlacedDetail(order, new Date("2026-12-05T09:00:00Z"));
        const valid = contract.validate(detail);
        expect(valid, describeErrors(contract.validate)).toBe(true);
      });
    }
  }
});
