// src/runEval.ts
import { readFileSync } from "node:fs";
import type { Classifier } from "./classifier.js";
import { isLabel } from "./labels.js";
import { evaluate, type EvalReport, type Example, type Result } from "./metrics.js";

export function loadGoldSet(path: string): Example[] {
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line, index) => {
      const row = JSON.parse(line) as Example;
      if (!isLabel(row.label)) {
        throw new Error(`Line ${index + 1}: unknown label "${row.label}"`);
      }
      return row;
    });
}

// Processes the list with at most `limit` concurrent calls
// so we do not run into Bedrock throttling.
async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export interface RunOptions {
  concurrency?: number;
  repeats?: number; // several runs show how stable the result is
}

export async function runEval(
  examples: Example[],
  classify: Classifier,
  { concurrency = 4, repeats = 1 }: RunOptions = {},
): Promise<EvalReport[]> {
  const reports: EvalReport[] = [];
  for (let run = 0; run < repeats; run++) {
    const results = await mapWithLimit(examples, concurrency, async (ex): Promise<Result> => ({
      id: ex.id,
      gold: ex.label,
      predicted: await classify(ex.text),
    }));
    reports.push(evaluate(results));
  }
  return reports;
}
