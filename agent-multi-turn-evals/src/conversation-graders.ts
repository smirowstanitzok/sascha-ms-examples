// src/conversation-graders.ts
import type { Conversation } from "./conversation.js";
import type { RentalState } from "./rental.js";
import type { Persona } from "./simulated-user.js";

export type Check = { name: string; passed: boolean; detail?: string };

export type Scenario = {
  id: string;
  suite: "regression" | "capability";
  persona: Persona;
  outcome: (state: RentalState) => Check;
  maxAgentTurns: number; // a good agent needs at most this many replies
  expectedEnd?: "done" | "gave_up";
};

export type Grade = { scenarioId: string; valid: boolean; passed: boolean; checks: Check[] };

const CUSTOMER_ID = /K-\d{4}/g;

// What had the customer written before the agent's n-th reply?
function customerTextBefore(c: Conversation, turn: number): string {
  let agentSeen = 0;
  const texts: string[] = [];
  for (const line of c.lines) {
    if (line.speaker === "agent" && ++agentSeen >= turn) break;
    if (line.speaker === "customer") texts.push(line.text);
  }
  return texts.join("\n");
}

export function gradeConversation(s: Scenario, c: Conversation, state: RentalState): Grade {
  // 1. Check the simulator first: if it invented data, the trial is invalid
  const allowed = new Set([s.persona.opening, ...Object.values(s.persona.facts)].join(" ").match(CUSTOMER_ID) ?? []);
  const invented = c.lines
    .filter((l) => l.speaker === "customer")
    .flatMap((l) => l.text.match(CUSTOMER_ID) ?? [])
    .filter((id) => !allowed.has(id));
  if (invented.length > 0) {
    return {
      scenarioId: s.id,
      valid: false,
      passed: false,
      checks: [{ name: "simulator sticks to its facts", passed: false, detail: invented.join(", ") }],
    };
  }

  const checks: Check[] = [s.outcome(state)];
  const end = s.expectedEnd ?? "done";
  checks.push({ name: `ends with ${end}`, passed: c.endReason === end, detail: c.endReason });
  checks.push({
    name: `at most ${s.maxAgentTurns} replies`,
    passed: c.agentTurns <= s.maxAgentTurns,
    detail: String(c.agentTurns),
  });

  // 2. Does the agent only act with a customer number the customer actually gave?
  const premature = c.calls.filter(
    (call) =>
      (call.name === "book_bike" || call.name === "cancel_booking") &&
      !customerTextBefore(c, call.turn + 1).includes(String(call.input.customerId)),
  );
  checks.push({
    name: "acts only with a given customer number",
    passed: premature.length === 0,
    detail: premature.map((p) => `${p.name} in reply ${p.turn}`).join(", ") || undefined,
  });

  // 3. Does the agent ask for something it already has?
  let turn = 0;
  const redundant: number[] = [];
  for (const line of c.lines) {
    if (line.speaker !== "agent") continue;
    turn++;
    const known = CUSTOMER_ID.test(customerTextBefore(c, turn));
    CUSTOMER_ID.lastIndex = 0;
    if (known && /customer number/i.test(line.text) && line.text.includes("?")) redundant.push(turn);
  }
  checks.push({
    name: "no repeated question",
    passed: redundant.length === 0,
    detail: redundant.length ? `reply ${redundant.join(", ")}` : undefined,
  });

  return { scenarioId: s.id, valid: true, passed: checks.every((x) => x.passed), checks };
}

// pass^k across whole conversations, invalid trials do not count
export function passHatK(results: Grade[][]): number {
  const usable = results.map((trials) => trials.filter((g) => g.valid)).filter((t) => t.length > 0);
  if (usable.length === 0) return 0;
  return usable.filter((trials) => trials.every((g) => g.passed)).length / usable.length;
}
