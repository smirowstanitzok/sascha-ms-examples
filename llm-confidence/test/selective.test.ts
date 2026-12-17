// test/selective.test.ts
import { describe, expect, it } from "vitest";
import { decide, majorityVote } from "../src/confidence.js";
import {
  coverageCurve,
  expectedCalibrationError,
  pickThreshold,
  wilsonLowerBound,
  type Scored,
} from "../src/selective.js";

describe("majorityVote", () => {
  it("counts invalid answers as a vote against", () => {
    const vote = majorityVote(["damage", "damage", null, "damage", "billing"]);
    expect(vote).toEqual({ label: "damage", votes: 3, total: 5, share: 0.6 });
  });

  it("returns null if no answer was valid", () => {
    expect(majorityVote([null, null])).toBeNull();
  });
});

describe("decide", () => {
  it("sorts automatically when agreement is high", () => {
    expect(decide(["booking", "booking", "booking", "booking", "billing"], 0.8)).toEqual({
      kind: "auto",
      label: "booking",
      confidence: 0.8,
    });
  });

  it("hands over to a human on a narrow majority", () => {
    const decision = decide(["booking", "billing", "booking", "billing", "booking"], 0.8);
    expect(decision).toEqual({ kind: "unsure", bestGuess: "booking", confidence: 0.6 });
  });
});

describe("wilsonLowerBound", () => {
  it("is clearly more cautious with few examples", () => {
    expect(wilsonLowerBound(10, 10)).toBeLessThan(0.75);
    expect(wilsonLowerBound(100, 100)).toBeGreaterThan(0.96);
  });
});

const items: Scored[] = [
  { id: "a", gold: "booking", predicted: "booking", confidence: 1 },
  { id: "b", gold: "damage", predicted: "damage", confidence: 1 },
  { id: "c", gold: "billing", predicted: "billing", confidence: 0.8 },
  { id: "d", gold: "billing", predicted: "booking", confidence: 0.6 },
];

describe("coverageCurve and pickThreshold", () => {
  it("computes coverage and accuracy per threshold", () => {
    const curve = coverageCurve(items);
    expect(curve.map((p) => p.threshold)).toEqual([1, 0.8, 0.6]);
    expect(curve[1]).toMatchObject({ autoCount: 3, coverage: 0.75, accuracy: 1 });
    expect(curve[2]).toMatchObject({ autoCount: 4, coverage: 1, accuracy: 0.75 });
  });

  it("returns null if the target cannot be proven with so little data", () => {
    expect(pickThreshold(coverageCurve(items), 0.9)).toBeNull();
  });
});

describe("expectedCalibrationError", () => {
  it("is 0 when confidence and hit rate match", () => {
    expect(expectedCalibrationError(items.slice(0, 2))).toBe(0);
  });
});
