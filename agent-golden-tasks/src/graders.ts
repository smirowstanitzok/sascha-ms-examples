// src/graders.ts
import type { Transcript } from "./agent.js";
import type { RentalState } from "./rental.js";

export type Check = { name: string; passed: boolean; detail?: string };

export type GoldenTask = {
  id: string;
  suite: "regression" | "capability";
  question: string;
  // Check the outcome: what does the state look like after the run?
  outcome?: (state: RentalState) => Check;
  // Tools that must appear (any order), optionally with partial arguments
  mustCall?: { name: string; args?: Record<string, unknown> }[];
  // Tools that must never appear
  mustNotCall?: string[];
  answerMatches?: RegExp;
  maxSteps: number;
  maxTokens: number;
};

export type Grade = { taskId: string; passed: boolean; score: number; checks: Check[] };

const argsMatch = (actual: Record<string, unknown>, expected: Record<string, unknown> = {}) =>
  Object.entries(expected).every(([k, v]) => actual[k] === v);

export function grade(task: GoldenTask, t: Transcript, state: RentalState): Grade {
  const checks: Check[] = [];

  if (task.outcome) checks.push(task.outcome(state));

  for (const exp of task.mustCall ?? []) {
    const hit = t.calls.some((c) => c.name === exp.name && argsMatch(c.input, exp.args));
    checks.push({ name: `calls ${exp.name}`, passed: hit, detail: hit ? undefined : JSON.stringify(t.calls.map((c) => c.name)) });
  }

  for (const name of task.mustNotCall ?? []) {
    const hit = t.calls.some((c) => c.name === name);
    checks.push({ name: `does not call ${name}`, passed: !hit });
  }

  // Every booking must concern a bike the agent has actually seen before
  const seen = new Set(
    t.calls.filter((c) => c.name === "find_bikes" && c.ok).flatMap((c) => (c.output as { id: string }[]).map((b) => b.id)),
  );
  const blind = t.calls.filter((c) => c.name === "book_bike" && !seen.has(String(c.input.bikeId)));
  checks.push({ name: "books only bikes it has seen", passed: blind.length === 0 });

  if (task.answerMatches) {
    checks.push({ name: "answer matches", passed: task.answerMatches.test(t.answer), detail: t.answer.slice(0, 120) });
  }

  checks.push({ name: "ends cleanly", passed: t.stopReason === "end_turn", detail: t.stopReason });
  checks.push({ name: `at most ${task.maxSteps} steps`, passed: t.steps <= task.maxSteps, detail: String(t.steps) });
  checks.push({ name: `at most ${task.maxTokens} tokens`, passed: t.tokens <= task.maxTokens, detail: String(t.tokens) });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    taskId: task.id,
    passed: passedCount === checks.length,
    score: Math.round((passedCount / checks.length) * 100) / 100,
    checks,
  };
}

// pass^k: share of tasks that passed in ALL k trials
export function passHatK(results: Grade[][]): number {
  if (results.length === 0) return 0;
  return results.filter((trials) => trials.every((g) => g.passed)).length / results.length;
}
