// src/athena-query.ts
import {
  AthenaClient,
  GetQueryExecutionCommand,
  GetQueryResultsCommand,
  StartQueryExecutionCommand,
  StopQueryExecutionCommand,
  type QueryExecution,
} from '@aws-sdk/client-athena';

export type Row = Record<string, string | null>;

export interface QueryOptions {
  sql: string;
  parameters?: string[];
  workgroup: string;
  database: string;
  maxWaitMs: number;
}

export interface QueryResult {
  queryId: string;
  rows: Row[];
  runtimeMs?: number;
  dpuMillis?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Starts a query and waits for a final state.
// Important for DuckDB workgroups: StartQueryExecution succeeds even for
// invalid SQL. Only the status tells you whether the query worked.
export async function runQuery(
  client: Pick<AthenaClient, 'send'>,
  opt: QueryOptions,
): Promise<QueryResult> {
  const start = await client.send(
    new StartQueryExecutionCommand({
      QueryString: opt.sql,
      ExecutionParameters: opt.parameters,
      WorkGroup: opt.workgroup,
      QueryExecutionContext: { Database: opt.database },
    }),
  );
  const queryId = start.QueryExecutionId;
  if (!queryId) throw new Error('Athena did not return a QueryExecutionId');

  const deadline = Date.now() + opt.maxWaitMs;
  let wait = 200;
  let execution: QueryExecution | undefined;

  while (true) {
    const response = await client.send(
      new GetQueryExecutionCommand({ QueryExecutionId: queryId }),
    );
    execution = response.QueryExecution;
    const state = execution?.Status?.State;
    if (state === 'SUCCEEDED') break;
    if (state === 'FAILED' || state === 'CANCELLED') {
      const reason =
        execution?.Status?.AthenaError?.ErrorMessage ??
        execution?.Status?.StateChangeReason ??
        'unknown';
      throw new Error(`Query ${queryId} ${state}: ${reason}`);
    }
    if (Date.now() + wait > deadline) {
      await client.send(new StopQueryExecutionCommand({ QueryExecutionId: queryId }));
      throw new Error(`Query ${queryId} cancelled after ${opt.maxWaitMs} ms`);
    }
    await sleep(wait);
    wait = Math.min(wait * 2, 2000);
  }

  const rows = await readResult(client, queryId);
  return {
    queryId,
    rows,
    runtimeMs: execution?.Statistics?.TotalExecutionTimeInMillis,
    // With DuckDB this arrives a few minutes after the query ends, so it is often missing.
    dpuMillis: execution?.Statistics?.DpuConsumedInMillis,
  };
}

async function readResult(
  client: Pick<AthenaClient, 'send'>,
  queryId: string,
): Promise<Row[]> {
  const rows: Row[] = [];
  let columns: string[] = [];
  let nextToken: string | undefined;
  let firstPage = true;

  do {
    const page = await client.send(
      new GetQueryResultsCommand({ QueryExecutionId: queryId, NextToken: nextToken }),
    );
    if (firstPage) {
      columns = (page.ResultSet?.ResultSetMetadata?.ColumnInfo ?? []).map((c) => c.Name ?? '');
    }
    const raw = page.ResultSet?.Rows ?? [];
    raw.forEach((row, i) => {
      const values = (row.Data ?? []).map((d) => d.VarCharValue ?? null);
      // For SELECT, the first row of the first page is the header row.
      const isHeader = firstPage && i === 0 && values.every((v, j) => v === columns[j]);
      if (isHeader) return;
      rows.push(Object.fromEntries(columns.map((c, j) => [c, values[j] ?? null])));
    });
    firstPage = false;
    nextToken = page.NextToken;
  } while (nextToken);

  return rows;
}

// Rough cost estimate: DPU milliseconds times price per DPU hour.
export function estimateCostUsd(dpuMillis: number, pricePerDpuHour = 0.35): number {
  return (dpuMillis / 3_600_000) * pricePerDpuHour;
}
