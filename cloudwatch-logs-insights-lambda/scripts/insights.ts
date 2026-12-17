// scripts/insights.ts
// Usage: npx tsx scripts/insights.ts <query> <log-group> [hours]
import {
  CloudWatchLogsClient,
  GetQueryResultsCommand,
  StartQueryCommand,
  type GetQueryResultsCommandOutput,
} from "@aws-sdk/client-cloudwatch-logs";
import { QUERIES, type QueryName } from "./queries.js";

const client = new CloudWatchLogsClient({});
const FINAL_STATES = new Set(["Complete", "Failed", "Cancelled", "Timeout", "Unknown"]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runQuery(
  query: string,
  logGroups: string[],
  hours: number,
): Promise<GetQueryResultsCommandOutput> {
  const end = Math.floor(Date.now() / 1000);
  const start = end - hours * 3600;

  const { queryId } = await client.send(
    new StartQueryCommand({
      logGroupNames: logGroups,
      startTime: start,
      endTime: end,
      queryString: query,
    }),
  );
  if (!queryId) throw new Error("No queryId received");

  // Logs Insights works asynchronously: poll for the result until the query is done.
  for (let attempt = 0; attempt < 120; attempt++) {
    const result = await client.send(new GetQueryResultsCommand({ queryId }));
    if (result.status && FINAL_STATES.has(result.status)) return result;
    await sleep(1000);
  }
  throw new Error(`Query ${queryId} is still not done after 2 minutes`);
}

export function toTable(result: GetQueryResultsCommandOutput): Record<string, string>[] {
  return (result.results ?? []).map((row) =>
    Object.fromEntries(
      row
        .filter((cell) => cell.field && cell.field !== "@ptr")
        .map((cell) => [cell.field as string, cell.value ?? ""]),
    ),
  );
}

async function main(): Promise<void> {
  const [name, logGroup, hoursText = "24"] = process.argv.slice(2);
  if (!name || !logGroup || !(name in QUERIES)) {
    console.error(`Usage: npx tsx scripts/insights.ts <${Object.keys(QUERIES).join("|")}> <log-group> [hours]`);
    process.exit(1);
  }

  const result = await runQuery(QUERIES[name as QueryName], [logGroup], Number(hoursText));
  if (result.status !== "Complete") {
    console.error(`Query finished with status ${result.status}`);
    process.exit(1);
  }

  console.table(toTable(result));
  const mb = (result.statistics?.bytesScanned ?? 0) / 1_000_000;
  console.log(`Scanned: ${mb.toFixed(1)} MB, matched: ${result.statistics?.recordsMatched ?? 0}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
