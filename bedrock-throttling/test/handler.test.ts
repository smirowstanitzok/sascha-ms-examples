// test/handler.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { ChangeMessageVisibilityCommand, SQSClient } from '@aws-sdk/client-sqs';
import type { SQSEvent } from 'aws-lambda';

process.env.MODEL_ID = 'eu.example-model-id';
process.env.QUEUE_URL = 'https://sqs.eu-central-1.amazonaws.com/123456789012/blurbs';
process.env.BEDROCK_MAX_ATTEMPTS = '1';

const { createHandler, throttleDelaySeconds } = await import('../src/handler.js');

const bedrockMock = mockClient(BedrockRuntimeClient);
const sqsMock = mockClient(SQSClient);

function throttle() {
  return Object.assign(new Error('Too many tokens, please wait before trying again.'), {
    name: 'ThrottlingException',
    $metadata: { httpStatusCode: 429 },
  });
}

function event(n: number): SQSEvent {
  return {
    Records: Array.from({ length: n }, (_, i) => ({
      messageId: `m${i + 1}`,
      receiptHandle: `r${i + 1}`,
      body: JSON.stringify({ bookId: `b${i + 1}`, title: `Book ${i + 1}`, author: 'A. Author', notes: 'Novel' }),
      attributes: { ApproximateReceiveCount: '1' },
    })),
  } as unknown as SQSEvent;
}

const ok = { output: { message: { role: 'assistant', content: [{ text: 'A short description.' }] } }, usage: { inputTokens: 80, outputTokens: 40, totalTokens: 120 }, $metadata: { attempts: 1 } };

beforeEach(() => {
  bedrockMock.reset();
  sqsMock.reset();
  sqsMock.on(ChangeMessageVisibilityCommand).resolves({});
});

describe('handler', () => {
  it('reports no failures when everything works', async () => {
    bedrockMock.on(ConverseCommand).resolves(ok as never);
    const save = vi.fn(async () => {});
    const res = await createHandler(save)(event(3));
    expect(res.batchItemFailures).toEqual([]);
    expect(save).toHaveBeenCalledTimes(3);
  });

  it('stops after the first throttle and delays the rest', async () => {
    bedrockMock.on(ConverseCommand).resolvesOnce(ok as never).rejects(throttle());
    const res = await createHandler(async () => {})(event(4));
    expect(res.batchItemFailures.map((f) => f.itemIdentifier)).toEqual(['m2', 'm3', 'm4']);
    expect(bedrockMock.commandCalls(ConverseCommand)).toHaveLength(2);
    expect(sqsMock.commandCalls(ChangeMessageVisibilityCommand)).toHaveLength(3);
  });

  it('sets max_tokens to match the task', async () => {
    bedrockMock.on(ConverseCommand).resolves(ok as never);
    await createHandler(async () => {})(event(1));
    const input = bedrockMock.commandCalls(ConverseCommand)[0].args[0].input;
    expect(input.inferenceConfig?.maxTokens).toBe(400);
  });

  it('returns transient errors without extra delay', async () => {
    bedrockMock.on(ConverseCommand).rejects(Object.assign(new Error('busy'), { name: 'ServiceUnavailableException', $metadata: { httpStatusCode: 503 } }));
    const res = await createHandler(async () => {})(event(2));
    expect(res.batchItemFailures).toHaveLength(2);
    expect(sqsMock.commandCalls(ChangeMessageVisibilityCommand)).toHaveLength(0);
  });
});

describe('throttleDelaySeconds', () => {
  it('waits at least one minute and grows with each receive', () => {
    expect(throttleDelaySeconds(1, () => 0)).toBe(60);
    expect(throttleDelaySeconds(2, () => 0)).toBe(120);
    expect(throttleDelaySeconds(3, () => 0.5)).toBe(270);
    expect(throttleDelaySeconds(10, () => 1)).toBe(540);
  });
});
