// test/shipping-consumer.test.ts
// Consumer side: do our own examples match the contract, and can the handler process them?
import { describe, expect, it } from "vitest";
import { toParcelLabel, type ShippingView } from "../consumers/shipping/handle-order-placed.js";
import { describeErrors, loadContracts } from "./contracts.js";

const shipping = loadContracts().find((contract) => contract.consumer === "shipping");

describe("Shipping: own contract", () => {
  it("exists and has examples", () => {
    expect(shipping).toBeDefined();
    expect(shipping!.examples.length).toBeGreaterThan(0);
  });

  for (const example of shipping?.examples ?? []) {
    it(`example ${example.name} matches the contract`, () => {
      const valid = shipping!.validate(example.event);
      expect(valid, describeErrors(shipping!.validate)).toBe(true);
    });

    it(`example ${example.name} produces a parcel label`, () => {
      const label = toParcelLabel(example.event as ShippingView);
      expect(label.recipient).toHaveLength(4);
      expect(label.bookCount).toBeGreaterThan(0);
    });
  }
});
