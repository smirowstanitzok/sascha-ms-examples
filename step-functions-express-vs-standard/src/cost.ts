// src/cost.ts
// Prices for US East (N. Virginia), checked on 2026-11-29:
// https://aws.amazon.com/step-functions/pricing/
export const PRICES = {
  standardPerTransition: 0.000025,
  standardFreeTransitions: 4_000,
  expressPerRequest: 1.0 / 1_000_000,
  // Duration tiers in USD per GB-hour
  expressGbHourTiers: [
    { upTo: 1_000, price: 0.06 },
    { upTo: 5_000, price: 0.03 },
    { upTo: Infinity, price: 0.01642 },
  ],
} as const;

export interface WorkloadInput {
  executionsPerMonth: number;
  // Task states on the happy path, without start and end
  taskStates: number;
  // Additional transitions caused by retries per execution
  retriesPerExecution?: number;
  avgDurationSeconds: number;
  // Estimated memory in MB, rounded up to 64 MB chunks
  memoryMb?: number;
}

export interface CostResult {
  standard: number;
  express: number;
  cheaper: 'standard' | 'express';
}

const round = (value: number) => Math.round(value * 100) / 100;

export function standardCost(input: WorkloadInput): number {
  // Counting like the AWS pricing examples: start + task states + end
  const perExecution = input.taskStates + 2 + (input.retriesPerExecution ?? 0);
  const billable = Math.max(
    0,
    perExecution * input.executionsPerMonth - PRICES.standardFreeTransitions,
  );
  return round(billable * PRICES.standardPerTransition);
}

export function billedMemoryGb(memoryMb = 50): number {
  const chunks = Math.max(1, Math.ceil(memoryMb / 64));
  return (chunks * 64) / 1024;
}

export function billedSeconds(durationSeconds: number): number {
  // Express duration is rounded up to the next 100 ms
  return Math.ceil(durationSeconds * 10) / 10;
}

export function expressCost(input: WorkloadInput): number {
  const requests = input.executionsPerMonth * PRICES.expressPerRequest;
  const gbSeconds =
    input.executionsPerMonth *
    billedSeconds(input.avgDurationSeconds) *
    billedMemoryGb(input.memoryMb);
  let remainingGbHours = gbSeconds / 3600;
  let duration = 0;
  let lowerBound = 0;
  for (const tier of PRICES.expressGbHourTiers) {
    const tierSize = tier.upTo - lowerBound;
    const used = Math.min(remainingGbHours, tierSize);
    duration += used * tier.price;
    remainingGbHours -= used;
    lowerBound = tier.upTo;
    if (remainingGbHours <= 0) break;
  }
  return round(requests + duration);
}

export function compare(input: WorkloadInput): CostResult {
  const standard = standardCost(input);
  const express = expressCost(input);
  return { standard, express, cheaper: express <= standard ? 'express' : 'standard' };
}

// Seconds of Express duration (first tier) that cost as much as one Standard transition
export function breakEvenSecondsPerTransition(memoryMb = 50): number {
  const pricePerGbSecond = PRICES.expressGbHourTiers[0].price / 3600;
  return PRICES.standardPerTransition / (pricePerGbSecond * billedMemoryGb(memoryMb));
}
