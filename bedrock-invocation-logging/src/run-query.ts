// src/run-query.ts
import {
  CloudWatchLogsClient,
  GetQueryResultsCommand,
  StartQueryCommand,
} from '@aws-sdk/client-cloudwatch-logs';
import { toRecord } from './tuning.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runQuery(
  client: CloudWatchLogsClient,
  logGroupName: string,
  queryString: string,
  days: number,
  pollMs = 1000,
): Promise<Record<string, string>[]> {
  const endTime = Math.floor(Date.now() / 1000);
  const startTime = endTime - days * 24 * 60 * 60;

  const { queryId } = await client.send(
    new StartQueryCommand({ logGroupName, queryString, startTime, endTime }),
  );
  if (!queryId) throw new Error('Logs Insights returned no query ID');

  for (let attempt = 0; attempt < 60; attempt++) {
    const result = await client.send(new GetQueryResultsCommand({ queryId }));
    if (result.status === 'Complete') return (result.results ?? []).map(toRecord);
    if (result.status === 'Failed' || result.status === 'Cancelled' || result.status === 'Timeout') {
      throw new Error(`Query ended with status ${result.status}`);
    }
    await sleep(pollMs);
  }
  throw new Error('Query took too long');
}
