// src/shedder.ts
export type Priority = 'critical' | 'high' | 'low';

export interface ShedderOptions {
  /** Dependency latency that still counts as healthy (milliseconds) */
  targetLatencyMs: number;
  /** Weight of new samples in the moving average (0 to 1) */
  alpha?: number;
  /** Older samples count as stale, then nothing is shed */
  staleAfterMs?: number;
  /** Share of would-be rejected requests that pass as probes */
  probeRate?: number;
  now?: () => number;
  random?: () => number;
}

export type Decision =
  | { accept: true; probe: boolean }
  | { accept: false; reason: 'deadline' | 'overload'; retryAfterSeconds: number };

// Pressure (measured latency / target latency) at which each priority gets shed
const SHED_AT: Record<Priority, number> = {
  low: 1,
  high: 2,
  critical: Number.POSITIVE_INFINITY,
};

export class LoadShedder {
  private ewmaMs = 0;
  private lastSampleAt = Number.NEGATIVE_INFINITY;
  private readonly targetLatencyMs: number;
  private readonly alpha: number;
  private readonly staleAfterMs: number;
  private readonly probeRate: number;
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(options: ShedderOptions) {
    this.targetLatencyMs = options.targetLatencyMs;
    this.alpha = options.alpha ?? 0.2;
    this.staleAfterMs = options.staleAfterMs ?? 30_000;
    this.probeRate = options.probeRate ?? 0.05;
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
  }

  /** Report the measured duration after every dependency call */
  record(latencyMs: number): void {
    const fresh = this.now() - this.lastSampleAt <= this.staleAfterMs;
    this.ewmaMs = fresh ? this.alpha * latencyMs + (1 - this.alpha) * this.ewmaMs : latencyMs;
    this.lastSampleAt = this.now();
  }

  /** 0 = no data, 1 = exactly at target latency, 2 = twice as slow */
  pressure(): number {
    if (this.now() - this.lastSampleAt > this.staleAfterMs) return 0;
    return this.ewmaMs / this.targetLatencyMs;
  }

  decide(priority: Priority, remainingBudgetMs: number, expectedWorkMs: number): Decision {
    // Do not even start requests whose caller will not wait for the result
    if (remainingBudgetMs < expectedWorkMs) {
      return { accept: false, reason: 'deadline', retryAfterSeconds: 1 };
    }
    const pressure = this.pressure();
    if (pressure < SHED_AT[priority]) return { accept: true, probe: false };
    // Let a small share through anyway so we notice when things improve
    if (this.random() < this.probeRate) return { accept: true, probe: true };
    return { accept: false, reason: 'overload', retryAfterSeconds: Math.min(30, Math.ceil(pressure * 2)) };
  }
}
