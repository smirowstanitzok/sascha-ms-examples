// src/check.ts
import { z } from "zod";
import type { Section } from "./sources";

// This is the shape the model's answer must have.
export const ModelAnswer = z.object({
  answer: z.string().nullable(),
  citations: z.array(
    z.object({
      section: z.string(),
      quote: z.string(),
    }),
  ),
});
export type ModelAnswer = z.infer<typeof ModelAnswer>;

export type Status = "cited" | "not-cited" | "no-answer";

export interface CheckResult {
  status: Status;
  problems: string[];
}

const MIN_WORDS = 4;

// Normalizes text so that typographic differences don't cause false alarms.
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[„“”"«»]/g, '"')
    .replace(/[‚‘’']/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,;:!?]+$/, "");
}

// All numbers in a text, e.g. "150" or "4.50".
export function numbers(text: string): string[] {
  return text.match(/\d+(?:[.,]\d+)?/g) ?? [];
}

export function checkAnswer(raw: ModelAnswer, sources: Section[]): CheckResult {
  const problems: string[] = [];

  if (raw.answer === null) {
    return { status: "no-answer", problems };
  }
  if (raw.citations.length === 0) {
    return { status: "not-cited", problems: ["The answer contains no citations."] };
  }

  for (const citation of raw.citations) {
    const section = sources.find((s) => s.id === citation.section);
    if (!section) {
      problems.push(`Section ${citation.section} does not exist.`);
      continue;
    }
    const quote = normalize(citation.quote);
    if (quote.split(" ").length < MIN_WORDS) {
      problems.push(`Quote from ${citation.section} is too short: "${citation.quote}"`);
      continue;
    }
    if (!normalize(section.text).includes(quote)) {
      problems.push(`Quote is not in ${citation.section}: "${citation.quote}"`);
    }
  }

  // Every number in the answer must appear in one of the quotes.
  const citedNumbers = new Set(raw.citations.flatMap((c) => numbers(c.quote)));
  for (const n of numbers(raw.answer)) {
    if (!citedNumbers.has(n)) {
      problems.push(`The number ${n} is not backed by any quote.`);
    }
  }

  return { status: problems.length === 0 ? "cited" : "not-cited", problems };
}
