// src/selective.ts
import type { Label } from "./labels.js";

export interface Scored {
  id: string;
  gold: Label;
  predicted: Label | null;
  confidence: number; // 0 to 1
}

export interface CurvePoint {
  threshold: number;
  autoCount: number; // number of emails that would be sorted automatically
  coverage: number; // share of emails sorted automatically
  accuracy: number; // accuracy on these emails only
  accuracyLow: number; // conservative lower bound (Wilson, 95%)
}

// Lower bound of the 95% Wilson interval for a hit rate.
// With small samples it is clearly lower than the measured rate.
export function wilsonLowerBound(correct: number, total: number, z = 1.96): number {
  if (total === 0) return 0;
  const p = correct / total;
  const denominator = 1 + (z * z) / total;
  const center = p + (z * z) / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  return (center - margin) / denominator;
}

// For every possible threshold: how much is handled automatically, and how well?
export function coverageCurve(items: Scored[]): CurvePoint[] {
  const thresholds = [...new Set(items.map((i) => i.confidence))].sort((a, b) => b - a);
  return thresholds.map((threshold) => {
    const auto = items.filter((i) => i.confidence >= threshold && i.predicted !== null);
    const correct = auto.filter((i) => i.predicted === i.gold).length;
    return {
      threshold,
      autoCount: auto.length,
      coverage: items.length === 0 ? 0 : auto.length / items.length,
      accuracy: auto.length === 0 ? 0 : correct / auto.length,
      accuracyLow: wilsonLowerBound(correct, auto.length),
    };
  });
}

// Picks the threshold with the highest coverage whose conservative
// accuracy (lower bound) still meets the target.
export function pickThreshold(curve: CurvePoint[], targetAccuracy: number): CurvePoint | null {
  const ok = curve.filter((p) => p.accuracyLow >= targetAccuracy);
  if (ok.length === 0) return null;
  return ok.reduce((best, p) => (p.coverage > best.coverage ? p : best));
}

export interface Bin {
  from: number;
  to: number;
  count: number;
  avgConfidence: number;
  accuracy: number;
}

// Splits predictions into bins by confidence (reliability table).
export function reliabilityBins(items: Scored[], binCount = 5): Bin[] {
  const bins: Bin[] = [];
  for (let b = 0; b < binCount; b++) {
    const from = b / binCount;
    const to = (b + 1) / binCount;
    const inBin = items.filter((i) =>
      b === binCount - 1 ? i.confidence >= from && i.confidence <= to : i.confidence >= from && i.confidence < to,
    );
    const correct = inBin.filter((i) => i.predicted === i.gold).length;
    const sumConf = inBin.reduce((s, i) => s + i.confidence, 0);
    bins.push({
      from,
      to,
      count: inBin.length,
      avgConfidence: inBin.length ? sumConf / inBin.length : 0,
      accuracy: inBin.length ? correct / inBin.length : 0,
    });
  }
  return bins;
}

// Expected Calibration Error: weighted gap between confidence and hit rate.
// 0 means perfectly calibrated.
export function expectedCalibrationError(items: Scored[], binCount = 5): number {
  if (items.length === 0) return 0;
  return reliabilityBins(items, binCount).reduce(
    (sum, bin) => sum + (bin.count / items.length) * Math.abs(bin.accuracy - bin.avgConfidence),
    0,
  );
}
