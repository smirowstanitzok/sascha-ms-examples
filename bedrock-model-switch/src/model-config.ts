// src/model-config.ts
import { createHash } from 'node:crypto';

export interface ModelConfig {
  /** Model that receives most requests */
  stable: string;
  /** New model under test (optional) */
  candidate?: string;
  /** Share of requests for the new model, 0 to 100 */
  candidatePercent: number;
}

export type Variant = 'stable' | 'candidate';

// Claude models only, either direct or via a cross-Region inference profile
const MODEL_ID = /^((eu|us|apac|global)\.)?anthropic\.claude-[a-z0-9-]+-v\d+:\d+$/;

export function parseModelConfig(raw: unknown): ModelConfig {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Configuration is not a JSON object');
  }
  const { stable, candidate, candidatePercent = 0 } = raw as Record<string, unknown>;

  if (typeof stable !== 'string' || !MODEL_ID.test(stable)) {
    throw new Error(`Invalid model ID in "stable": ${String(stable)}`);
  }
  if (candidate !== undefined && (typeof candidate !== 'string' || !MODEL_ID.test(candidate))) {
    throw new Error(`Invalid model ID in "candidate": ${String(candidate)}`);
  }
  if (
    typeof candidatePercent !== 'number' ||
    !Number.isInteger(candidatePercent) ||
    candidatePercent < 0 ||
    candidatePercent > 100
  ) {
    throw new Error('"candidatePercent" must be an integer from 0 to 100');
  }
  if (candidatePercent > 0 && candidate === undefined) {
    throw new Error('"candidatePercent" is greater than 0, but "candidate" is missing');
  }
  return { stable, candidate, candidatePercent };
}

/** Maps a key (e.g. a customer ID) to a stable bucket from 0 to 99 */
export function bucketOf(routingKey: string): number {
  const hash = createHash('sha256').update(routingKey).digest();
  return hash.readUInt32BE(0) % 100;
}

export function pickModel(
  config: ModelConfig,
  routingKey: string,
): { variant: Variant; modelId: string } {
  if (config.candidate && bucketOf(routingKey) < config.candidatePercent) {
    return { variant: 'candidate', modelId: config.candidate };
  }
  return { variant: 'stable', modelId: config.stable };
}
