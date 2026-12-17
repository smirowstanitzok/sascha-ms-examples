// scripts/queries.ts
// The queries from the article, kept in one place.
export const QUERIES = {
  errors: `fields @timestamp, @requestId, @message
| filter @message like /(?i)(error|exception|task timed out)/
| sort @timestamp desc
| limit 50`,

  timeouts: `filter @message like /Task timed out/
| stats count(*) as timeouts by bin(1h)`,

  memory: `filter @type = "REPORT"
| stats max(@maxMemoryUsed / 1000000) as maxMB,
        pct(@maxMemoryUsed / 1000000, 95) as p95MB,
        max(@memorySize / 1000000) as configuredMB,
        max(@maxMemoryUsed / @memorySize * 100) as maxUsagePercent
  by @log`,

  coldstarts: `filter @type = "REPORT"
| stats count(*) as invocations,
        count(@initDuration) as coldStarts,
        count(@initDuration) / count(*) * 100 as coldStartPercent,
        avg(@initDuration) as avgInitMs
  by bin(1h)`,

  duration: `filter @type = "REPORT"
| stats pct(@duration, 50) as p50,
        pct(@duration, 95) as p95,
        pct(@duration, 99) as p99,
        max(@duration) as maximum
  by bin(15m)`,

  cost: `filter @type = "REPORT"
| stats count(*) as invocations,
        sum(@billedDuration / 1000 * @memorySize / 1000000 / 1024) as gbSeconds
  by @log`,
} as const;

export type QueryName = keyof typeof QUERIES;
