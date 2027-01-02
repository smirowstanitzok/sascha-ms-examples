// fitness/config.fitness.test.ts
import { describe, expect, it } from "vitest";
import { loadConfig } from "./serverless-config.js";

const config = loadConfig();
const functions = Object.entries(config.functions);
const resources = config.resources?.Resources ?? {};

// Budget for synchronous APIs: HTTP API cuts off at 30 seconds anyway,
// but users should get an answer much sooner.
const MAX_API_TIMEOUT_SECONDS = 10;

describe("Fitness: serverless.yml", () => {
  it.each(functions)("%s sets an explicit timeout", (_name, fn) => {
    expect(fn.timeout, "timeout missing, the default (6 s) is rarely a conscious choice").toBeTypeOf("number");
  });

  it.each(functions.filter(([, fn]) => fn.events?.some((e) => "httpApi" in e || "http" in e)))(
    "API function %s answers within the time budget",
    (_name, fn) => {
      expect(fn.timeout ?? 6).toBeLessThanOrEqual(MAX_API_TIMEOUT_SECONDS);
    },
  );

  it.each(functions)("%s keeps logs for a limited time", (_name, fn) => {
    const retention = fn.logRetentionInDays ?? config.provider.logRetentionInDays;
    expect(retention, "logRetentionInDays missing: logs would be kept forever").toBeTypeOf("number");
  });

  const sqsConsumers = functions.flatMap(([name, fn]) =>
    (fn.events ?? [])
      .filter((e) => "sqs" in e)
      .map((e) => {
        const arn = typeof e.sqs === "string" ? e.sqs : e.sqs.arn;
        const queueId = typeof arn === "object" && arn.GetAtt ? String(arn.GetAtt).split(".")[0] : undefined;
        return [name, fn.timeout ?? 6, queueId] as const;
      }),
  );

  it.each(sqsConsumers)("queue of %s has a dead-letter queue", (_name, _timeout, queueId) => {
    expect(queueId, "queue must be defined in resources").toBeDefined();
    expect(resources[queueId!]?.Properties?.RedrivePolicy, `${queueId} has no RedrivePolicy`).toBeDefined();
  });

  it.each(sqsConsumers)("visibility timeout of the %s queue is at least 6x the function timeout", (_name, timeout, queueId) => {
    const visibility = resources[queueId!]?.Properties?.VisibilityTimeout ?? 30;
    expect(visibility).toBeGreaterThanOrEqual(timeout * 6);
  });
});
