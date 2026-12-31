// test/check.test.ts
import { describe, expect, it } from "vitest";
import { RENTAL_TERMS } from "../src/sources";
import { checkAnswer, normalize } from "../src/check";

describe("checkAnswer", () => {
  it("accepts a correctly cited answer", () => {
    const result = checkAnswer(
      {
        answer: "For an e-bike you pay a 150 euro deposit.",
        citations: [{ section: "A2", quote: "For every e-bike you leave a deposit of 150 euros." }],
      },
      RENTAL_TERMS,
    );
    expect(result.status).toBe("cited");
  });

  it("detects an invented quote", () => {
    const result = checkAnswer(
      {
        answer: "The deposit is 100 euros.",
        citations: [{ section: "A2", quote: "The deposit is 100 euros per bike." }],
      },
      RENTAL_TERMS,
    );
    expect(result.status).toBe("not-cited");
    expect(result.problems[0]).toMatch(/is not in A2/);
  });

  it("detects a number that no quote supports", () => {
    const result = checkAnswer(
      {
        answer: "Every started hour costs 5 euros.",
        citations: [{ section: "A1", quote: "you pay 4 euros for every hour" }],
      },
      RENTAL_TERMS,
    );
    expect(result.problems).toContain("The number 5 is not backed by any quote.");
  });

  it("rejects quotes that are too short and unknown sections", () => {
    const result = checkAnswer(
      {
        answer: "A flat tyre is free.",
        citations: [
          { section: "A3", quote: "free of charge" },
          { section: "A9", quote: "We repair a flat tyre free of charge." },
        ],
      },
      RENTAL_TERMS,
    );
    expect(result.problems).toHaveLength(2);
  });

  it("reports no-answer when the model passes", () => {
    expect(checkAnswer({ answer: null, citations: [] }, RENTAL_TERMS).status).toBe("no-answer");
  });
});

describe("normalize", () => {
  it("ignores quotation marks, whitespace and trailing punctuation", () => {
    expect(normalize("  We repair a   flat tyre “free of charge”. ")).toBe(
      normalize('We repair a flat tyre "free of charge"'),
    );
  });
});
