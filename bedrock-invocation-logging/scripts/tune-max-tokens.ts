// scripts/tune-max-tokens.ts
// Usage: npm run tune -- 14   (time range in days, default 14)
import { CloudWatchLogsClient } from '@aws-sdk/client-cloudwatch-logs';
import { QUERIES } from '../src/queries.js';
import { runQuery } from '../src/run-query.js';
import { suggestMaxTokens } from '../src/tuning.js';

const LOG_GROUP = '/library/bedrock/invocations';
// Current limits from your configuration
const CURRENT_LIMITS: Record<string, number> = {
  recommendation: 800,
  blurb: 400,
};

const days = Number(process.argv[2] ?? '14');
const client = new CloudWatchLogsClient({});

const [lengthRows, truncRows] = await Promise.all([
  runQuery(client, LOG_GROUP, QUERIES.outputLength, days),
  runQuery(client, LOG_GROUP, QUERIES.truncated, days),
]);

const suggestions = suggestMaxTokens(
  lengthRows.map((r) => ({ feature: r.feature, calls: Number(r.calls), p99: Number(r.p99) })),
  truncRows.map((r) => ({ feature: r.feature, calls: Number(r.calls), truncated: Number(r.truncated) })),
  CURRENT_LIMITS,
);

console.table(
  suggestions.map((s) => ({
    Feature: s.feature,
    Current: s.current,
    Suggested: s.suggested,
    'Truncated %': s.truncatedPct.toFixed(1),
    Verdict: s.verdict,
  })),
);
