// src/report.ts
// Evaluates the samples: coverage curve, threshold, calibration.
import { readFileSync } from "node:fs";
import type { Label } from "./labels.js";
import { majorityVote } from "./confidence.js";
import {
  coverageCurve,
  expectedCalibrationError,
  pickThreshold,
  reliabilityBins,
  type Scored,
} from "./selective.js";

const file = process.argv[2] ?? "data/samples.jsonl";
const target = Number(process.env.TARGET_ACCURACY ?? 0.9);
const pct = (x: number) => `${(x * 100).toFixed(1).padStart(5)}%`;

const items: Scored[] = readFileSync(file, "utf8")
  .split("\n")
  .filter((l) => l.trim())
  .map((line) => {
    const { id, gold, samples } = JSON.parse(line) as {
      id: string;
      gold: Label;
      samples: (Label | null)[];
    };
    const vote = majorityVote(samples);
    return { id, gold, predicted: vote?.label ?? null, confidence: vote?.share ?? 0 };
  });

const curve = coverageCurve(items);
console.log(`Emails: ${items.length}\n`);
console.log("Threshold  Automatic  Coverage  Accuracy  Lower bound");
for (const p of curve) {
  console.log(
    `${p.threshold.toFixed(2).padStart(9)}  ${String(p.autoCount).padStart(9)}  ${pct(p.coverage)}    ${pct(p.accuracy)}    ${pct(p.accuracyLow)}`,
  );
}

const choice = pickThreshold(curve, target);
console.log(
  choice
    ? `\nRecommended threshold (target ${pct(target).trim()}): ${choice.threshold.toFixed(2)} ` +
        `(${pct(choice.coverage).trim()} automatic, the rest goes to humans)`
    : `\nNo threshold reaches ${pct(target).trim()} – collect more data or improve the prompt.`,
);

console.log("\nCalibration (confidence vs. actual hit rate):");
for (const bin of reliabilityBins(items).filter((b) => b.count > 0)) {
  console.log(
    `  ${bin.from.toFixed(1)}–${bin.to.toFixed(1)}: ${String(bin.count).padStart(3)} emails, ` +
      `confidence ${pct(bin.avgConfidence)}, hits ${pct(bin.accuracy)}`,
  );
}
console.log(`Expected Calibration Error: ${expectedCalibrationError(items).toFixed(3)}`);
