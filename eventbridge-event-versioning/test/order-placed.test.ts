// test/order-placed.test.ts
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { OrderPlacedEnvelope, readOrderPlaced, UnsupportedEventError } from "../src/order-placed.js";
import { buildOrderPlaced } from "../src/publish-order.js";
import { compareSchemas } from "../src/schema-compat.js";
import { planShipping } from "../src/shipping.js";

const items = [{ isbn: "9783161484100", quantity: 3 }];

describe("readOrderPlaced", () => {
  it("lifts version 1 to version 2", () => {
    const order = readOrderPlaced({
      schemaVersion: 1,
      orderId: "o-1",
      customerId: "c-7",
      totalCents: 4590,
      items,
    });
    expect(order.customer.id).toBe("c-7");
    expect(order.total).toEqual({ amountCents: 4590, currency: "EUR" });
  });

  it("treats events without a version field as version 1", () => {
    const order = readOrderPlaced({ orderId: "o-2", customerId: "c-1", totalCents: 990, items });
    expect(order.schemaVersion).toBe(2);
  });

  it("tolerates unknown extra fields (tolerant reader)", () => {
    const order = readOrderPlaced({
      schemaVersion: 2,
      orderId: "o-3",
      customer: { id: "c-2" },
      total: { amountCents: 12000, currency: "CHF" },
      items,
      giftWrap: true, // new field the consumer does not know yet
    });
    expect(order).not.toHaveProperty("giftWrap");
  });

  it("rejects unknown versions with a clear error", () => {
    expect(() => readOrderPlaced({ schemaVersion: 3, orderId: "o-4" })).toThrow(UnsupportedEventError);
  });
});

describe("contract between producer and consumer", () => {
  it("the consumer understands what the producer publishes", () => {
    const detail = buildOrderPlaced({
      orderId: "o-5",
      customerId: "c-3",
      amountCents: 15900,
      currency: "EUR",
      items: [{ isbn: "9783161484100", quantity: 9 }],
    });
    const task = planShipping(readOrderPlaced(JSON.parse(JSON.stringify(detail))));
    expect(task).toEqual({ orderId: "o-5", customerId: "c-3", parcels: 2, insured: true });
  });
});

describe("compareSchemas", () => {
  const v2 = z.toJSONSchema(OrderPlacedEnvelope, { target: "draft-04" }) as object;

  it("reports a renamed field as a breaking change", () => {
    const renamed = OrderPlacedEnvelope.extend({
      detail: OrderPlacedEnvelope.shape.detail.omit({ orderId: true }).extend({ id: z.string() }),
    });
    const findings = compareSchemas(v2, z.toJSONSchema(renamed, { target: "draft-04" }) as object);
    expect(findings).toContainEqual(
      expect.objectContaining({ path: "$.detail.orderId", level: "breaking" }),
    );
  });

  it("lets a new optional field through", () => {
    const extended = OrderPlacedEnvelope.extend({
      detail: OrderPlacedEnvelope.shape.detail.extend({ giftWrap: z.boolean().optional() }),
    });
    const findings = compareSchemas(v2, z.toJSONSchema(extended, { target: "draft-04" }) as object);
    expect(findings.filter((f) => f.level === "breaking")).toEqual([]);
  });
});
