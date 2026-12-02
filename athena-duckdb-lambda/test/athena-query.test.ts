// test/athena-query.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimateCostUsd, runQuery } from '../src/athena-query';

// Small fake client: returns prepared responses in order.
function fakeClient(responses: Record<string, unknown[]>) {
  const calls: string[] = [];
  return {
    calls,
    send: async (cmd: { constructor: { name: string } }) => {
      const name = cmd.constructor.name;
      calls.push(name);
      const list = responses[name];
      if (!list?.length) throw new Error(`no response for ${name}`);
      return list.length > 1 ? list.shift() : list[0];
    },
  };
}

const base = { sql: 'SELECT 1', workgroup: 'wg', database: 'db', maxWaitMs: 5000 };

test('returns rows without the header row and reads DPU values', async () => {
  const client = fakeClient({
    StartQueryExecutionCommand: [{ QueryExecutionId: 'q1' }],
    GetQueryExecutionCommand: [
      { QueryExecution: { Status: { State: 'RUNNING' } } },
      { QueryExecution: { Status: { State: 'SUCCEEDED' }, Statistics: { DpuConsumedInMillis: 1000 } } },
    ],
    GetQueryResultsCommand: [
      {
        ResultSet: {
          ResultSetMetadata: { ColumnInfo: [{ Name: 'category' }, { Name: 'loans' }] },
          Rows: [
            { Data: [{ VarCharValue: 'category' }, { VarCharValue: 'loans' }] },
            { Data: [{ VarCharValue: 'Children' }, { VarCharValue: '3' }] },
          ],
        },
      },
    ],
  });
  const r = await runQuery(client as never, base);
  assert.deepEqual(r.rows, [{ category: 'Children', loans: '3' }]);
  assert.equal(r.dpuMillis, 1000);
});

test('throws on FAILED even though the start succeeded', async () => {
  const client = fakeClient({
    StartQueryExecutionCommand: [{ QueryExecutionId: 'q2' }],
    GetQueryExecutionCommand: [
      { QueryExecution: { Status: { State: 'FAILED', AthenaError: { ErrorMessage: 'Parser Error' } } } },
    ],
  });
  await assert.rejects(runQuery(client as never, base), /FAILED: Parser Error/);
});

test('cancels the query when the time budget runs out', async () => {
  const client = fakeClient({
    StartQueryExecutionCommand: [{ QueryExecutionId: 'q3' }],
    GetQueryExecutionCommand: [{ QueryExecution: { Status: { State: 'RUNNING' } } }],
    StopQueryExecutionCommand: [{}],
  });
  await assert.rejects(runQuery(client as never, { ...base, maxWaitMs: 100 }), /cancelled/);
  assert.ok(client.calls.includes('StopQueryExecutionCommand'));
});

test('estimates the cost from DPU milliseconds', () => {
  // 0.25 DPU × 1,000 ms = 250 DPU milliseconds
  assert.equal(estimateCostUsd(250).toFixed(7), '0.0000243');
});
