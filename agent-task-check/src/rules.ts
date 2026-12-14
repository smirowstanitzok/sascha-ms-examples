// src/rules.ts
// Check rules for an agent task. The field names match the labels
// in the issue form templates/agent-task.yml.
import { parseIssueBody, parseList } from './parse-issue.ts';

export const FIELDS = {
  goal: 'Goal',
  context: 'Context',
  done: 'Done when',
  offLimits: 'Off limits',
  budget: 'Diff budget (changed lines)',
} as const;

export const MAX_BUDGET = 800;
export const WARN_BUDGET = 400;

// Words that often hide an unclear task
const VAGUE = ['somehow', 'etc', 'optimize', 'improve', 'clean up', 'nicer', 'better'];

export type Finding = { level: 'error' | 'warning'; field: string; message: string };

export type TaskCheck = {
  ok: boolean;
  findings: Finding[];
  budget: number | null;
  offLimits: string[];
};

export function checkTask(body: string): TaskCheck {
  const s = parseIssueBody(body);
  const findings: Finding[] = [];
  const err = (field: string, message: string) => findings.push({ level: 'error', field, message });
  const warn = (field: string, message: string) => findings.push({ level: 'warning', field, message });

  // 1. Required fields present and filled in
  for (const label of Object.values(FIELDS)) {
    if (!s.get(label)) err(label, 'Field is missing or empty.');
  }

  // 2. The goal needs more than a keyword
  const goal = s.get(FIELDS.goal) ?? '';
  if (goal && goal.length < 30) err(FIELDS.goal, 'Goal is too short, describe the desired behaviour in one or two sentences.');

  // 3. The done-when criterion must contain at least one command you can run
  const done = s.get(FIELDS.done) ?? '';
  if (done && !/`[^`]+`/.test(done)) {
    err(FIELDS.done, 'No runnable command found. Name e.g. `npm test` or a specific test name in backticks.');
  }

  // 4. Off limits: paths or an explicit "none"
  const offRaw = s.get(FIELDS.offLimits) ?? '';
  const offLimits = /^none\.?$/i.test(offRaw.trim()) ? [] : parseList(offRaw);

  // 5. Diff budget as a whole number within a sensible range
  const budgetRaw = (s.get(FIELDS.budget) ?? '').trim();
  let budget: number | null = null;
  if (budgetRaw) {
    if (!/^\d+$/.test(budgetRaw)) {
      err(FIELDS.budget, 'Please enter a whole number, e.g. 200.');
    } else {
      budget = Number(budgetRaw);
      if (budget < 1 || budget > MAX_BUDGET) err(FIELDS.budget, `Allowed are 1 to ${MAX_BUDGET} lines. Please split larger tasks.`);
      else if (budget > WARN_BUDGET) warn(FIELDS.budget, `More than ${WARN_BUDGET} lines are hard to review. Can the task be split?`);
    }
  }

  // 6. Unclear words only as a hint, not as an error
  const text = `${goal}\n${s.get(FIELDS.context) ?? ''}`.toLowerCase();
  for (const word of VAGUE) {
    if (new RegExp(`\\b${word}\\b`).test(text)) {
      warn(FIELDS.goal, `Unclear word “${word}”: how do you know it is done?`);
    }
  }

  return { ok: !findings.some((f) => f.level === 'error'), findings, budget, offLimits };
}
