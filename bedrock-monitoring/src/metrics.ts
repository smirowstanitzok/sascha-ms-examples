// src/metrics.ts
// Writes token figures to the log in Embedded Metric Format (EMF).
// CloudWatch turns them into metrics automatically, without a PutMetricData call.
export const NAMESPACE = 'Library/AI';
export const SERVICE = 'library-ai';

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export function buildTokenMetric(
  task: string,
  usage: TokenUsage,
  maxTokens: number,
  stopReason: string | undefined,
  now: number = Date.now(),
) {
  return {
    _aws: {
      Timestamp: now,
      CloudWatchMetrics: [
        {
          Namespace: NAMESPACE,
          // Once per task and once for the whole service
          Dimensions: [['Service', 'Task'], ['Service']],
          Metrics: [
            { Name: 'InputTokens', Unit: 'Count' },
            { Name: 'OutputTokens', Unit: 'Count' },
            { Name: 'MaxTokens', Unit: 'Count' },
            { Name: 'Truncated', Unit: 'Count' },
          ],
        },
      ],
    },
    Service: SERVICE,
    Task: task,
    InputTokens: usage.inputTokens,
    OutputTokens: usage.outputTokens,
    MaxTokens: maxTokens,
    // 1 if the model had to stop because of max_tokens
    Truncated: stopReason === 'max_tokens' ? 1 : 0,
  };
}

export function logTokenMetric(metric: ReturnType<typeof buildTokenMetric>): void {
  // One line per call so that CloudWatch Logs recognizes it as EMF
  console.log(JSON.stringify(metric));
}
