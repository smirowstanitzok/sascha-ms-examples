// test/metrics.test.ts
import { describe, expect, it } from "vitest";
import { parseLabel } from "../src/classifier.js";
import { checkThresholds } from "../src/gate.js";
import { evaluate, type Result } from "../src/metrics.js";

const r = (gold: Result["gold"], predicted: Result["predicted"]): Result => ({ id: "x", gold, predicted });

describe("evaluate", () => {
  it("computes precision and recall per class", () => {
    const report = evaluate([
      r("damage", "damage"),
      r("damage", "billing"), // one damage report was missed
      r("billing", "billing"),
      r("booking", "booking"),
      r("other", "other"),
    ]);
    const damage = report.perClass.find((c) => c.label === "damage")!;
    const billing = report.perClass.find((c) => c.label === "billing")!;
    expect(damage.recall).toBe(0.5);
    expect(damage.precision).toBe(1);
    expect(billing.precision).toBe(0.5);
    expect(report.accuracy).toBe(0.8);
  });

  it("counts invalid answers as errors", () => {
    const report = evaluate([r("booking", "invalid"), r("booking", "booking")]);
    expect(report.invalidRate).toBe(0.5);
    expect(report.matrix.booking.invalid).toBe(1);
  });

  it("returns 0 instead of NaN when a class never occurs", () => {
    const report = evaluate([r("booking", "booking")]);
    expect(report.perClass.every((c) => Number.isFinite(c.f1))).toBe(true);
  });
});

describe("parseLabel", () => {
  it("tolerates punctuation and capitalization", () => {
    expect(parseLabel(" Damage.\n")).toBe("damage");
  });
  it("marks whole sentences as invalid", () => {
    expect(parseLabel("This is a booking request")).toBe("invalid");
  });
});

describe("checkThresholds", () => {
  it("reports recall for damage that is too low", () => {
    const report = evaluate([r("damage", "billing"), r("damage", "damage")]);
    const problems = checkThresholds([report], { minMacroF1: 0, maxInvalidRate: 1, minRecall: { damage: 0.95 } });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/Recall for "damage"/);
  });
});
