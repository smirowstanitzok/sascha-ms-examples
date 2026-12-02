// src/reset.ts
// Runs shortly after each budget period starts and switches the AI back to "normal".
import { loadState, saveState } from './state-store';

const PARAMETER_NAME = process.env.AI_MODE_PARAMETER ?? '';

export async function handler(): Promise<void> {
  const state = await loadState(PARAMETER_NAME);
  await saveState(PARAMETER_NAME, {
    mode: 'normal',
    lastMessageId: state.lastMessageId,
    changedAt: new Date().toISOString(),
  });
  console.log(JSON.stringify({ message: 'New budget period', before: state.mode, after: 'normal' }));
}
