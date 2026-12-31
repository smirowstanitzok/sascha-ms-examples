// src/ttft.ts
import type { ConverseStreamOutput } from '@aws-sdk/client-bedrock-runtime';

export interface StreamTimings {
  /** Milliseconds from the start of the request to the first text token */
  ttftMs: number | null;
  /** Milliseconds from the start of the request to the end of the stream */
  totalMs: number;
  inputTokens: number;
  outputTokens: number;
  /** Output tokens per second after the first token */
  otps: number | null;
  /** latencyMs from the Bedrock metadata event */
  bedrockLatencyMs: number | null;
}

export type Clock = () => number;

/**
 * Passes on the text chunks from a ConverseStream
 * and measures time to first token and throughput along the way.
 * startedAt is the moment your handler accepted the request.
 */
export async function* measureStream(
  events: AsyncIterable<ConverseStreamOutput>,
  startedAt: number,
  onDone: (timings: StreamTimings) => void,
  now: Clock = () => performance.now(),
): AsyncGenerator<string> {
  let firstTokenAt: number | null = null;
  let inputTokens = 0;
  let outputTokens = 0;
  let bedrockLatencyMs: number | null = null;

  for await (const event of events) {
    const text = event.contentBlockDelta?.delta?.text;
    // Only the first real text chunk counts, not messageStart
    if (text) {
      if (firstTokenAt === null) firstTokenAt = now();
      yield text;
    }
    if (event.metadata) {
      inputTokens = event.metadata.usage?.inputTokens ?? 0;
      outputTokens = event.metadata.usage?.outputTokens ?? 0;
      bedrockLatencyMs = event.metadata.metrics?.latencyMs ?? null;
    }
  }

  const endedAt = now();
  const decodeMs = firstTokenAt === null ? 0 : endedAt - firstTokenAt;
  onDone({
    ttftMs: firstTokenAt === null ? null : Math.round(firstTokenAt - startedAt),
    totalMs: Math.round(endedAt - startedAt),
    inputTokens,
    outputTokens,
    otps: decodeMs > 0 && outputTokens > 0
      ? Math.round((outputTokens / decodeMs) * 1000 * 10) / 10
      : null,
    bedrockLatencyMs,
  });
}
