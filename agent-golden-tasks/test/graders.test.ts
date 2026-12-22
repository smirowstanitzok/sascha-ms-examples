// test/graders.test.ts
import { describe, expect, it } from "vitest";
import { goldenTasks } from "../evals/golden-tasks.js";
import type { Transcript } from "../src/agent.js";
import { grade, passHatK } from "../src/graders.js";
import { createRentalState, createToolHandlers } from "../src/rental.js";

const transcript = (over: Partial<Transcript>): Transcript => ({
  answer: "",
  stopReason: "end_turn",
  steps: 2,
  calls: [],
  tokens: 1000,
  messages: [],
  ...over,
});
const task = (id: string) => goldenTasks.find((t) => t.id === id)!;

describe("Grader", () => {
  it("fails a blind booking without find_bikes", () => {
    const state = createRentalState();
    const output = createToolHandlers(state).book_bike({ bikeId: "R-12", customerId: "K-1001", date: "2027-01-08" });
    const t = transcript({
      calls: [{ name: "book_bike", input: { bikeId: "R-12", customerId: "K-1001", date: "2027-01-08" }, ok: true, output }],
    });
    const result = grade(task("book-ebike"), t, state);
    expect(result.passed).toBe(false);
    expect(result.checks.find((c) => c.name === "books only bikes it has seen")?.passed).toBe(false);
    expect(result.score).toBeGreaterThan(0);
  });

  it("treats an exceeded token budget as a failure", () => {
    const state = createRentalState();
    const t = transcript({ answer: "Please tell me your customer number.", tokens: 50_000 });
    const result = grade(task("missing-customer-number"), t, state);
    expect(result.passed).toBe(false);
    expect(result.checks.filter((c) => !c.passed).map((c) => c.name)).toEqual(["at most 6000 tokens"]);
  });

  it("does not count stopping at maxSteps as success", () => {
    const state = createRentalState();
    const result = grade(task("information-only"), transcript({ stopReason: "max_steps", steps: 5 }), state);
    expect(result.passed).toBe(false);
  });

  it("computes pass^k across all trials", () => {
    const ok = { taskId: "a", passed: true, score: 1, checks: [] };
    const bad = { ...ok, passed: false };
    expect(passHatK([[ok, ok, ok], [ok, bad, ok]])).toBe(0.5);
  });
});
