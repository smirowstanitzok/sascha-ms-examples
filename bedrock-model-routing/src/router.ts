// src/router.ts
import type { ConverseCommandInput, ConverseCommandOutput } from "@aws-sdk/client-bedrock-runtime";
import { classify, type AskRequest, type Tier } from "./classify.ts";

// The function that calls Bedrock – replaced by a fake in tests
export type ConverseFn = (input: ConverseCommandInput) => Promise<ConverseCommandOutput>;

export interface RouterConfig {
  models: Record<Tier, string>; // model IDs or inference profiles per tier
  maxTokens: number;
  expectJson?: boolean;
}

export interface Attempt {
  tier: Tier;
  modelId: string;
  outcome: "ok" | "escalated" | "error";
  detail?: string;
  inputTokens?: number;
  outputTokens?: number;
}

export interface RouteResult {
  answer: string;
  finalTier: Tier;
  reasons: string[];
  attempts: Attempt[];
}

// Errors where a second attempt with the other model is worth it
const RETRYABLE_ERRORS = new Set([
  "ThrottlingException",
  "ServiceUnavailableException",
  "ModelNotReadyException",
  "ModelTimeoutException",
]);

const textOf = (out: ConverseCommandOutput): string =>
  (out.output?.message?.content ?? [])
    .map((block) => ("text" in block && block.text ? block.text : ""))
    .join("")
    .trim();

// Checks whether the small model's answer is usable
function weakness(out: ConverseCommandOutput, answer: string, expectJson: boolean): string | undefined {
  if (out.stopReason !== "end_turn") return `stopReason ${out.stopReason}`;
  if (answer.length === 0) return "empty answer";
  if (expectJson) {
    try {
      JSON.parse(answer);
    } catch {
      return "not valid JSON";
    }
  }
  return undefined;
}

export async function routeAndAsk(req: AskRequest, cfg: RouterConfig, converse: ConverseFn): Promise<RouteResult> {
  const decision = classify(req);
  const attempts: Attempt[] = [];
  const order: Tier[] = decision.tier === "light" ? ["light", "heavy"] : ["heavy"];

  for (const tier of order) {
    const modelId = cfg.models[tier];
    const isLast = tier === order[order.length - 1];
    try {
      const out = await converse({
        modelId,
        messages: [{ role: "user", content: [{ text: req.prompt }] }],
        inferenceConfig: { maxTokens: cfg.maxTokens, temperature: 0.2 },
      });
      const answer = textOf(out);
      const problem = isLast ? undefined : weakness(out, answer, cfg.expectJson ?? false);
      attempts.push({
        tier,
        modelId,
        outcome: problem ? "escalated" : "ok",
        detail: problem,
        inputTokens: out.usage?.inputTokens,
        outputTokens: out.usage?.outputTokens,
      });
      if (!problem) return { answer, finalTier: tier, reasons: decision.reasons, attempts };
    } catch (err) {
      const name = err instanceof Error ? err.name : "UnknownError";
      attempts.push({ tier, modelId, outcome: "error", detail: name });
      // Only fall back to the other model on transient errors
      if (isLast || !RETRYABLE_ERRORS.has(name)) throw err;
    }
  }
  throw new Error("No model returned an answer");
}
