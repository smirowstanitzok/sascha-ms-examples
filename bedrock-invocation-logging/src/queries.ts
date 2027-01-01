// src/queries.ts
// Logs Insights queries for Bedrock invocation logging.
// Created as saved queries by the CDK stack and used by the script.

export const QUERIES = {
  tokensPerFeature: `fields requestMetadata.feature as feature,
       input.inputTokenCount as inTokens,
       output.outputTokenCount as outTokens
| stats sum(inTokens) as inputTokens,
        sum(outTokens) as outputTokens,
        count(*) as calls
        by feature, modelId
| sort outputTokens desc`,

  outputLength: `fields requestMetadata.feature as feature,
       output.outputTokenCount as outTokens
| filter ispresent(outTokens)
| stats count(*) as calls,
        pct(outTokens, 50) as p50,
        pct(outTokens, 95) as p95,
        pct(outTokens, 99) as p99,
        max(outTokens) as maxOut
        by feature
| sort p99 desc`,

  truncated: `parse @message /"stop_?[rR]eason"\\s*:\\s*"(?<reason>[^"]+)"/
| fields requestMetadata.feature as feature
| stats count(*) as calls,
        sum(strcontains(reason, "max_tokens")) as truncated
        by feature
| sort truncated desc`,

  latency: `fields modelId,
       output.outputBodyJson.metrics.latencyMs as latency
| filter ispresent(latency)
| stats count(*) as calls,
        pct(latency, 50) as p50,
        pct(latency, 95) as p95
        by modelId`,

  promptGrowth: `fields requestMetadata.feature as feature,
       input.inputTokenCount as inTokens
| stats avg(inTokens) as avgInput,
        max(inTokens) as maxInput
        by bin(1d), feature`,

  missingMetadata: `filter not ispresent(requestMetadata.feature)
| stats count(*) as calls by identity.arn, modelId
| sort calls desc`,
} as const;

export type QueryName = keyof typeof QUERIES;
