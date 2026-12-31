// test/ttft.test.ts
import { describe, expect, it } from 'vitest';
import type { ConverseStreamOutput } from '@aws-sdk/client-bedrock-runtime';
import { measureStream, type StreamTimings } from '../src/ttft.js';
import { buildEmf } from '../src/metrics.js';

async function* fakeStream(events: ConverseStreamOutput[]): AsyncGenerator<ConverseStreamOutput> {
  for (const event of events) yield event;
}

// A clock that returns the next value from the list on every call
function fakeClock(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

const events = [
  { messageStart: { role: 'assistant' } },
  { contentBlockDelta: { contentBlockIndex: 0, delta: { text: 'Hello' } } },
  { contentBlockDelta: { contentBlockIndex: 0, delta: { text: ' world' } } },
  { messageStop: { stopReason: 'end_turn' } },
  { metadata: { usage: { inputTokens: 40, outputTokens: 50, totalTokens: 90 }, metrics: { latencyMs: 1900 } } },
] as ConverseStreamOutput[];

describe('measureStream', () => {
  it('measures the time to the first text token, not to messageStart', async () => {
    let result: StreamTimings | undefined;
    const chunks: string[] = [];
    // first token at 800 ms, end at 1800 ms, start at 0
    for await (const c of measureStream(fakeStream(events), 0, (t) => (result = t), fakeClock([800, 1800]))) {
      chunks.push(c);
    }
    expect(chunks.join('')).toBe('Hello world');
    expect(result).toEqual({
      ttftMs: 800,
      totalMs: 1800,
      inputTokens: 40,
      outputTokens: 50,
      otps: 50,
      bedrockLatencyMs: 1900,
    });
  });

  it('returns null when no text arrives', async () => {
    let result: StreamTimings | undefined;
    const empty = [{ messageStart: { role: 'assistant' } }] as ConverseStreamOutput[];
    for await (const _ of measureStream(fakeStream(empty), 0, (t) => (result = t), fakeClock([500]))) {
      // nothing
    }
    expect(result?.ttftMs).toBeNull();
    expect(result?.otps).toBeNull();
    expect(result?.totalMs).toBe(500);
  });
});

describe('buildEmf', () => {
  it('writes TTFT with ModelId as the only dimension', () => {
    const emf = buildEmf(
      { ttftMs: 800, totalMs: 1800, inputTokens: 40, outputTokens: 50, otps: 50, bedrockLatencyMs: 1900 },
      'eu.example-model',
      'req-1',
      1_700_000_000_000,
    );
    const directive = (emf._aws as { CloudWatchMetrics: { Dimensions: string[][]; Metrics: { Name: string }[] }[] })
      .CloudWatchMetrics[0];
    expect(directive.Dimensions).toEqual([['ModelId']]);
    expect(directive.Metrics.map((m) => m.Name)).toContain('TimeToFirstToken');
    expect(emf.TimeToFirstToken).toBe(800);
    expect(emf.requestId).toBe('req-1');
  });

  it('omits TimeToFirstToken when no token arrived', () => {
    const emf = buildEmf(
      { ttftMs: null, totalMs: 500, inputTokens: 40, outputTokens: 0, otps: null, bedrockLatencyMs: null },
      'eu.example-model',
      'req-2',
    );
    expect(emf).not.toHaveProperty('TimeToFirstToken');
  });
});
