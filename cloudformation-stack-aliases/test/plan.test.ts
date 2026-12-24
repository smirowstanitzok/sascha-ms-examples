// test/plan.test.ts
import { describe, expect, it } from "vitest";
import { planAliases } from "../src/plan.js";

const stacks = [
  { name: "test-rental-final" },
  { name: "poc-bookings-db", alias: "prod-euc1-bookings-db" },
  { name: "rental-api-dev", alias: "old-name" },
  { name: "prod-euc1-checkout" },
];

describe("planAliases", () => {
  it("plans a new alias", () => {
    expect(planAliases(stacks, { "test-rental-final": "prod-euc1-rental" })).toEqual([
      { type: "set", stack: "test-rental-final", alias: "prod-euc1-rental" },
    ]);
  });

  it("skips an alias that is already set", () => {
    const [a] = planAliases(stacks, { "poc-bookings-db": "prod-euc1-bookings-db" });
    expect(a.type).toBe("skip");
  });

  it("reports an error when the stack already has another alias", () => {
    const [a] = planAliases(stacks, { "rental-api-dev": "dev-euc1-rental-api" });
    expect(a).toMatchObject({ type: "error", reason: expect.stringMatching(/old-name/) });
  });

  it("rejects an alias that matches an existing stack name", () => {
    const [a] = planAliases(stacks, { "test-rental-final": "prod-euc1-checkout" });
    expect(a).toMatchObject({ type: "error", reason: "Name already belongs to a stack" });
  });

  it("rejects invalid names", () => {
    for (const bad of ["1-rental", "rental_prod", "x".repeat(129)]) {
      const [a] = planAliases(stacks, { "test-rental-final": bad });
      expect(a.type).toBe("error");
    }
  });

  it("detects the same alias for two stacks", () => {
    const actions = planAliases(stacks, {
      "test-rental-final": "prod-euc1-neu",
      "prod-euc1-checkout": "prod-euc1-neu",
    });
    expect(actions.map((a) => a.type)).toEqual(["set", "error"]);
  });

  it("reports unknown stacks", () => {
    const [a] = planAliases(stacks, { "does-not-exist": "prod-euc1-x" });
    expect(a).toMatchObject({ type: "error", reason: "Stack not found" });
  });
});
