// src/metrics.ts
import type { StreamTimings } from './ttft.js';

export const NAMESPACE = 'Library/ReadingHelper';

/** Builds a log entry in the Embedded Metric Format (EMF). */
export function buildEmf(
  timings: StreamTimings,
  modelId: string,
  requestId: string,
  timestamp = Date.now(),
): Record<string, unknown> {
  const metrics = [
    { Name: 'ResponseTime', Unit: 'Milliseconds' },
    { Name: 'OutputTokens', Unit: 'Count' },
  ];
  const values: Record<string, number> = {
    ResponseTime: timings.totalMs,
    OutputTokens: timings.outputTokens,
  };
  // No first token means no TTFT, so better write no value at all
  if (timings.ttftMs !== null) {
    metrics.push({ Name: 'TimeToFirstToken', Unit: 'Milliseconds' });
    values.TimeToFirstToken = timings.ttftMs;
  }
  if (timings.otps !== null) {
    metrics.push({ Name: 'OutputTokensPerSecond', Unit: 'Count/Second' });
    values.OutputTokensPerSecond = timings.otps;
  }

  return {
    _aws: {
      Timestamp: timestamp,
      CloudWatchMetrics: [
        { Namespace: NAMESPACE, Dimensions: [['ModelId']], Metrics: metrics },
      ],
    },
    ModelId: modelId,
    ...values,
    // Properties only, no dimensions: this keeps it cheap
    requestId,
    inputTokens: timings.inputTokens,
    bedrockLatencyMs: timings.bedrockLatencyMs,
  };
}

export function emitTimings(timings: StreamTimings, modelId: string, requestId: string): void {
  console.log(JSON.stringify(buildEmf(timings, modelId, requestId)));
}
