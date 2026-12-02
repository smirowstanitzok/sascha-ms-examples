// src/loans.ts
import { AthenaClient } from '@aws-sdk/client-athena';
import type { Context } from 'aws-lambda';
import { estimateCostUsd, runQuery } from './athena-query';

const client = new AthenaClient({});

const SQL = `
SELECT category, count(*) AS loans
FROM loans
WHERE strftime(borrowed_on, '%Y-%m') = ?
GROUP BY ALL
ORDER BY loans DESC
LIMIT 5`;

export interface LoansEvent {
  month: string; // format YYYY-MM, e.g. 2026-11
}

export async function handler(event: LoansEvent, context: Context) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(event.month ?? '')) {
    return { statusCode: 400, error: 'month must use the format YYYY-MM' };
  }

  const result = await runQuery(client, {
    sql: SQL,
    // Execution parameters are SQL literals: strings need single quotes.
    parameters: [`'${event.month}'`],
    workgroup: process.env.WORKGROUP!,
    database: process.env.DATABASE!,
    // Keep 3 seconds for the response and logging.
    maxWaitMs: context.getRemainingTimeInMillis() - 3000,
  });

  console.log(
    JSON.stringify({
      queryId: result.queryId,
      runtimeMs: result.runtimeMs,
      dpuMillis: result.dpuMillis,
      costUsd: result.dpuMillis ? estimateCostUsd(result.dpuMillis) : 'not available yet',
    }),
  );

  return { statusCode: 200, month: event.month, topCategories: result.rows };
}
