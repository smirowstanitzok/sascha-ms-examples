// test/classify.test.ts
import { describe, expect, it } from "vitest";
import { CATEGORIES, FALLBACK, SYSTEM_PROMPT, parseAnswer } from "../src/classify.js";

describe("parseAnswer", () => {
  it("reads clean JSON", () => {
    const c = parseAnswer('{"category":"booking","urgent":false,"summary":"Move appointment"}');
    expect(c).toEqual({ category: "booking", urgent: false, summary: "Move appointment" });
  });

  it("handles a code fence and surrounding text", () => {
    const c = parseAnswer('Sure!\n```json\n{"category":"repair","urgent":true,"summary":"Flat tyre"}\n```');
    expect(c.category).toBe("repair");
  });

  it.each([
    ["no JSON", "I am not sure."],
    ["unknown category", '{"category":"praise","urgent":false,"summary":"Thanks"}'],
    ["wrong type", '{"category":"repair","urgent":"yes","summary":"x"}'],
    ["truncated", '{"category":"repair","urgent":tr'],
  ])("falls back on %s", (_name, text) => {
    expect(parseAnswer(text)).toEqual(FALLBACK);
  });
});

describe("SYSTEM_PROMPT", () => {
  it("names all allowed categories", () => {
    for (const c of CATEGORIES) expect(SYSTEM_PROMPT).toContain(c);
  });
});
