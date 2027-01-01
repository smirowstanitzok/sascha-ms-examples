// src/tuning.ts
// Derives a maxTokens suggestion per feature from the log analysis.

export interface LengthRow {
  feature: string;
  calls: number;
  p99: number;
}

export interface TruncationRow {
  feature: string;
  calls: number;
  truncated: number;
}

export type Verdict = 'not-enough-data' | 'raise' | 'lower' | 'keep';

export interface Suggestion {
  feature: string;
  current: number;
  suggested: number;
  truncatedPct: number;
  verdict: Verdict;
}

export const MIN_CALLS = 200;
const HEADROOM = 1.25; // 25 % headroom above the p99
const STEP = 64; // round to even values

const roundUp = (value: number) => Math.ceil(value / STEP) * STEP;

export function suggestMaxTokens(
  lengths: LengthRow[],
  truncations: TruncationRow[],
  currentLimits: Record<string, number>,
): Suggestion[] {
  return Object.entries(currentLimits).map(([feature, current]) => {
    const length = lengths.find((row) => row.feature === feature);
    const trunc = truncations.find((row) => row.feature === feature);
    const calls = length?.calls ?? 0;
    const truncatedPct = trunc && trunc.calls > 0 ? (trunc.truncated / trunc.calls) * 100 : 0;

    if (!length || calls < MIN_CALLS) {
      return { feature, current, suggested: current, truncatedPct, verdict: 'not-enough-data' };
    }

    const fromP99 = roundUp(length.p99 * HEADROOM);

    // If answers get truncated, the p99 itself is already capped
    if (truncatedPct >= 2) {
      const suggested = Math.max(fromP99, roundUp(current * 1.5));
      return { feature, current, suggested, truncatedPct, verdict: 'raise' };
    }

    if (fromP99 < current * 0.7) {
      return { feature, current, suggested: fromP99, truncatedPct, verdict: 'lower' };
    }

    return { feature, current, suggested: current, truncatedPct, verdict: 'keep' };
  });
}

/** Turns a Logs Insights result row into a plain object. */
export function toRecord(row: { field?: string; value?: string }[]): Record<string, string> {
  const record: Record<string, string> = {};
  for (const cell of row) {
    if (cell.field && !cell.field.startsWith('@')) record[cell.field] = cell.value ?? '';
  }
  return record;
}
