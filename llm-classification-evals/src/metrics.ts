// src/metrics.ts
import { LABELS, type Label, type Prediction } from "./labels.js";

export interface Example {
  id: string;
  text: string;
  label: Label; // the "correct" answer from the gold set
}

export interface Result {
  id: string;
  gold: Label;
  predicted: Prediction;
}

export type ConfusionMatrix = Record<Label, Record<Prediction, number>>;

export interface ClassMetrics {
  label: Label;
  precision: number;
  recall: number;
  f1: number;
  support: number; // how many examples of this class are in the gold set
}

export interface EvalReport {
  total: number;
  accuracy: number;
  macroF1: number;
  invalidRate: number;
  perClass: ClassMetrics[];
  matrix: ConfusionMatrix;
}

const COLUMNS: Prediction[] = [...LABELS, "invalid"];

export function confusionMatrix(results: Result[]): ConfusionMatrix {
  const matrix = {} as ConfusionMatrix;
  for (const gold of LABELS) {
    matrix[gold] = {} as Record<Prediction, number>;
    for (const col of COLUMNS) matrix[gold][col] = 0;
  }
  for (const r of results) matrix[r.gold][r.predicted] += 1;
  return matrix;
}

// Dividing by 0 returns 0 instead of NaN here.
// That keeps the report readable even if a class was never predicted.
function ratio(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

export function evaluate(results: Result[]): EvalReport {
  const matrix = confusionMatrix(results);

  const perClass = LABELS.map((label): ClassMetrics => {
    const truePositives = matrix[label][label];
    const support = COLUMNS.reduce((sum, col) => sum + matrix[label][col], 0);
    const predictedAsLabel = LABELS.reduce((sum, gold) => sum + matrix[gold][label], 0);
    const precision = ratio(truePositives, predictedAsLabel);
    const recall = ratio(truePositives, support);
    const f1 = ratio(2 * precision * recall, precision + recall);
    return { label, precision, recall, f1, support };
  });

  const correct = results.filter((r) => r.gold === r.predicted).length;
  const invalid = results.filter((r) => r.predicted === "invalid").length;
  // Macro F1: every class counts the same, no matter how rare it is.
  const macroF1 = perClass.reduce((sum, c) => sum + c.f1, 0) / perClass.length;

  return {
    total: results.length,
    accuracy: ratio(correct, results.length),
    macroF1,
    invalidRate: ratio(invalid, results.length),
    perClass,
    matrix,
  };
}
