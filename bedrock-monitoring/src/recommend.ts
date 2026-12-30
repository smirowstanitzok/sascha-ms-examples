// src/recommend.ts
// Derives a suitable max_tokens value from measured output lengths.
export interface TaskStats {
  task: string;
  currentMaxTokens: number;
  p99OutputTokens: number | undefined;
  samples: number;
  truncated: number;
}

export interface Recommendation {
  task: string;
  action: 'keep' | 'lower' | 'raise' | 'too-few-samples';
  currentMaxTokens: number;
  suggestedMaxTokens: number;
  reason: string;
}

const MIN_SAMPLES = 50;
const MARGIN = 1.2; // 20% headroom above the p99
const STEP = 32; // round to tidy steps

export function roundUp(value: number, step: number = STEP): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

export function recommendMaxTokens(stats: TaskStats): Recommendation {
  const base = {
    task: stats.task,
    currentMaxTokens: stats.currentMaxTokens,
  };

  if (stats.samples < MIN_SAMPLES || stats.p99OutputTokens === undefined) {
    return {
      ...base,
      action: 'too-few-samples',
      suggestedMaxTokens: stats.currentMaxTokens,
      reason: `Only ${stats.samples} calls, at least ${MIN_SAMPLES} needed`,
    };
  }

  const truncationRate = stats.truncated / stats.samples;
  if (truncationRate > 0.01) {
    // More than 1% truncated answers: the limit is too tight
    return {
      ...base,
      action: 'raise',
      suggestedMaxTokens: roundUp(stats.currentMaxTokens * 1.5),
      reason: `${(truncationRate * 100).toFixed(1)} % of answers truncated`,
    };
  }

  const suggested = roundUp(stats.p99OutputTokens * MARGIN);
  if (suggested < stats.currentMaxTokens * 0.7) {
    return {
      ...base,
      action: 'lower',
      suggestedMaxTokens: suggested,
      reason: `p99 is ${Math.round(stats.p99OutputTokens)} tokens`,
    };
  }

  return {
    ...base,
    action: 'keep',
    suggestedMaxTokens: stats.currentMaxTokens,
    reason: 'Limit matches the measured answers',
  };
}
