// test/fifo-batch.test.ts
import type { SQSRecord } from 'aws-lambda';
import { describe, expect, it } from 'vitest';
import { processFifoBatch } from '../src/fifo-batch.ts';

function record(id: string, group: string): SQSRecord {
  return {
    messageId: id,
    body: '{}',
    attributes: { MessageGroupId: group, ApproximateReceiveCount: '1' },
  } as unknown as SQSRecord;
}

const batch = [record('a1', 'A'), record('b1', 'B'), record('a2', 'A'), record('b2', 'B')];

describe('processFifoBatch', () => {
  it('returns everything from the first failure in strict mode', async () => {
    const seen: string[] = [];
    const failures = await processFifoBatch(batch, async (r) => {
      seen.push(r.messageId);
      if (r.messageId === 'b1') throw new Error('broken');
    });
    expect(seen).toEqual(['a1', 'b1']);
    expect(failures.map((f) => f.itemIdentifier)).toEqual(['b1', 'a2', 'b2']);
  });

  it('stops only the affected group with continueOtherGroups', async () => {
    const seen: string[] = [];
    const failures = await processFifoBatch(
      batch,
      async (r) => {
        seen.push(r.messageId);
        if (r.messageId === 'b1') throw new Error('broken');
      },
      { continueOtherGroups: true },
    );
    expect(seen).toEqual(['a1', 'b1', 'a2']);
    expect(failures.map((f) => f.itemIdentifier)).toEqual(['b1', 'b2']);
  });

  it('reports no failures when everything works', async () => {
    const failures = await processFifoBatch(batch, async () => {});
    expect(failures).toEqual([]);
  });
});
