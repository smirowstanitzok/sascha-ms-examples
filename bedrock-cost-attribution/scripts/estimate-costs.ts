// scripts/estimate-costs.ts
import { readFileSync } from 'node:fs';

export interface InvocationLogRecord {
  requestMetadata?: Record<string, string>;
  input?: { inputTokenCount?: number };
  output?: { outputTokenCount?: number };
}

export interface Rate {
  inputPerMillion: number; // US dollars per 1M input tokens
  outputPerMillion: number; // US dollars per 1M output tokens
}

export interface CostLine {
  team: string;
  feature: string;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

// Estimates costs per team and feature from Bedrock invocation logs
export function estimateCosts(
  records: InvocationLogRecord[],
  rates: Record<string, Rate>,
): CostLine[] {
  const lines = new Map<string, CostLine>();

  for (const record of records) {
    const meta = record.requestMetadata ?? {};
    const team = meta.team ?? 'no-team';
    const feature = meta.feature ?? 'no-feature';
    const rate = rates[meta.model ?? ''];
    const inputTokens = record.input?.inputTokenCount ?? 0;
    const outputTokens = record.output?.outputTokenCount ?? 0;

    const key = `${team}|${feature}`;
    const line = lines.get(key) ?? { team, feature, calls: 0, inputTokens: 0, outputTokens: 0, usd: 0 };
    line.calls += 1;
    line.inputTokens += inputTokens;
    line.outputTokens += outputTokens;
    if (rate) {
      line.usd += (inputTokens / 1_000_000) * rate.inputPerMillion;
      line.usd += (outputTokens / 1_000_000) * rate.outputPerMillion;
    }
    lines.set(key, line);
  }

  return [...lines.values()]
    .map((line) => ({ ...line, usd: Math.round(line.usd * 10_000) / 10_000 }))
    .sort((a, b) => b.usd - a.usd);
}

export function parseNdjson(text: string): InvocationLogRecord[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as InvocationLogRecord);
}

// Example values! Enter the current prices from the Bedrock pricing page.
export const EXAMPLE_RATES: Record<string, Rate> = {
  'claude-haiku-4-5': { inputPerMillion: 1.0, outputPerMillion: 5.0 },
};

if (process.argv[1]?.endsWith('estimate-costs.ts')) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: npx tsx scripts/estimate-costs.ts <logs.ndjson>');
    process.exit(1);
  }
  const result = estimateCosts(parseNdjson(readFileSync(file, 'utf8')), EXAMPLE_RATES);
  console.table(result);
}
