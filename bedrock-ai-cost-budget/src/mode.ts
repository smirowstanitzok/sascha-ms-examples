// src/mode.ts
// Pure logic without AWS calls: which AI mode applies, and what happens on a budget alert?

export type AiMode = 'normal' | 'economy' | 'off';

export interface BudgetState {
  mode: AiMode;
  lastMessageId?: string;
  changedAt: string;
}

const STEPS: readonly AiMode[] = ['normal', 'economy', 'off'];

export function isAiMode(value: unknown): value is AiMode {
  return typeof value === 'string' && (STEPS as readonly string[]).includes(value);
}

// Every alert moves one step down, never past "off".
export function nextMode(mode: AiMode): AiMode {
  const index = STEPS.indexOf(mode);
  return STEPS[Math.min(index + 1, STEPS.length - 1)];
}

// Reads the stored state. Broken or missing values fall back to "normal",
// so a typo in the parameter cannot take down the whole function.
export function readState(raw: string | undefined): BudgetState {
  const fallback: BudgetState = { mode: 'normal', changedAt: new Date(0).toISOString() };
  if (!raw) return fallback;
  try {
    const data = JSON.parse(raw) as Partial<BudgetState>;
    if (!isAiMode(data.mode)) return fallback;
    return {
      mode: data.mode,
      lastMessageId: typeof data.lastMessageId === 'string' ? data.lastMessageId : undefined,
      changedAt: typeof data.changedAt === 'string' ? data.changedAt : fallback.changedAt,
    };
  } catch {
    return fallback;
  }
}

// SNS delivers at least once. If the same message arrives twice,
// it must not move the mode down a second time.
export function handleAlert(
  state: BudgetState,
  messageId: string,
  now: Date,
): { state: BudgetState; changed: boolean } {
  if (state.lastMessageId === messageId) {
    return { state, changed: false };
  }
  const newMode = nextMode(state.mode);
  return {
    state: { mode: newMode, lastMessageId: messageId, changedAt: now.toISOString() },
    changed: newMode !== state.mode,
  };
}

export interface Models {
  large: string;
  small: string;
}

export interface ModelChoice {
  modelId: string;
  maxTokens: number;
}

// "normal" uses the larger model, "economy" the small one with shorter answers,
// "off" does not call a model at all.
export function chooseModel(mode: AiMode, models: Models): ModelChoice | undefined {
  if (mode === 'normal') return { modelId: models.large, maxTokens: 600 };
  if (mode === 'economy') return { modelId: models.small, maxTokens: 250 };
  return undefined;
}
