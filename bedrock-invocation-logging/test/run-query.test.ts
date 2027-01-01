// test/run-query.test.ts
import {
  CloudWatchLogsClient,
  GetQueryResultsCommand,
  StartQueryCommand,
} from '@aws-sdk/client-cloudwatch-logs';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import { runQuery } from '../src/run-query.js';

const logsMock = mockClient(CloudWatchLogsClient);

describe('runQuery', () => {
  beforeEach(() => logsMock.reset());

  it('waits until the query is complete and returns records', async () => {
    logsMock.on(StartQueryCommand).resolves({ queryId: 'q-1' });
    logsMock
      .on(GetQueryResultsCommand)
      .resolvesOnce({ status: 'Running' })
      .resolvesOnce({
        status: 'Complete',
        results: [[{ field: 'feature', value: 'recommendation' }, { field: 'calls', value: '420' }]],
      });

    const rows = await runQuery(new CloudWatchLogsClient({}), '/test', 'stats count(*)', 7, 1);

    expect(rows).toEqual([{ feature: 'recommendation', calls: '420' }]);
    expect(logsMock.commandCalls(GetQueryResultsCommand)).toHaveLength(2);
  });

  it('throws on a failed query', async () => {
    logsMock.on(StartQueryCommand).resolves({ queryId: 'q-2' });
    logsMock.on(GetQueryResultsCommand).resolves({ status: 'Failed' });

    await expect(runQuery(new CloudWatchLogsClient({}), '/test', 'x', 1, 1)).rejects.toThrow(/Failed/);
  });
});
