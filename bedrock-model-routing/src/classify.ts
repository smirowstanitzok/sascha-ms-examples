// src/classify.ts
export type Tier = "light" | "heavy";
export type Task = "summarize" | "extract" | "classify" | "translate" | "code" | "analyze" | "chat";

export interface AskRequest {
  prompt: string;
  task?: Task;
  tier?: Tier | "auto";
}

export interface Decision {
  tier: Tier;
  score: number;
  reasons: string[];
}

const LIGHT_TASKS: Task[] = ["summarize", "extract", "classify", "translate"];
const HEAVY_TASKS: Task[] = ["code", "analyze"];

// Signal words that point to multi-step reasoning (German and English)
const HEAVY_HINTS = [
  /schritt f(ü|ue)r schritt/i,
  /\bbegr(ü|ue)nde/i,
  /\bvergleiche?\b/i,
  /\barchitektur/i,
  /\brefactor/i,
  /\bdebug/i,
  /\bwarum\b/i,
  /\btrade-?offs?\b/i,
  /\bstep by step\b/i,
  /\bexplain why\b/i,
];

// Rough estimate: about 4 characters per token is enough for a routing decision
export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

export function classify(req: AskRequest, longPromptTokens = 3000): Decision {
  // An explicit choice by the caller always wins
  if (req.tier === "light" || req.tier === "heavy") {
    return { tier: req.tier, score: 0, reasons: [`tier set by caller: ${req.tier}`] };
  }

  let score = 0;
  const reasons: string[] = [];

  if (req.task && HEAVY_TASKS.includes(req.task)) {
    score += 2;
    reasons.push(`task ${req.task} counts as demanding`);
  }
  if (req.task && LIGHT_TASKS.includes(req.task)) {
    score -= 1;
    reasons.push(`task ${req.task} counts as simple`);
  }
  if (req.prompt.includes("```")) {
    score += 1;
    reasons.push("prompt contains code");
  }
  const hits = HEAVY_HINTS.filter((re) => re.test(req.prompt)).length;
  if (hits > 0) {
    score += Math.min(hits, 2);
    reasons.push(`${hits} signal word(s) for multi-step reasoning`);
  }
  if (estimateTokens(req.prompt) > longPromptTokens) {
    score += 1;
    reasons.push("long prompt");
  }

  return { tier: score >= 2 ? "heavy" : "light", score, reasons };
}
