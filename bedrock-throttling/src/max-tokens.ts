// src/max-tokens.ts
// Output limits per task instead of one generous global value.
export const MAX_TOKENS = {
  blurb: 400, // catalog blurb, about 80 words
  keywords: 120, // five keywords
} as const;

export type Task = keyof typeof MAX_TOKENS;

// Estimates how much TPM quota Bedrock reserves when the request starts:
// input tokens + max_tokens.
export function initialReservation(inputTokens: number, maxTokens: number): number {
  return inputTokens + maxTokens;
}

// Estimates the final consumption: input + output × burndown rate.
export function finalConsumption(
  inputTokens: number,
  outputTokens: number,
  burndownRate: number,
  cacheWriteTokens = 0,
): number {
  return inputTokens + cacheWriteTokens + outputTokens * burndownRate;
}
