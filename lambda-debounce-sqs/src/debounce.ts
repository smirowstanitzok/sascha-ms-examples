// src/debounce.ts
// Pure decision logic without AWS calls, which makes it easy to test.

export interface DebounceState {
  version: number;           // incremented on every change
  processedVersion?: number; // last processed version
  pendingSince?: number;     // time of the first pending change (ms)
}

export interface DebounceMessage {
  bookId: string;
  version: number; // version at the time of sending
}

export type Decision =
  | { action: 'process'; version: number; reason: 'quiet' | 'max-wait' }
  | { action: 'skip'; reason: 'missing' | 'already-processed' | 'superseded' };

export function decide(
  state: DebounceState | undefined,
  msg: DebounceMessage,
  nowMs: number,
  maxWaitMs: number,
): Decision {
  if (!state) return { action: 'skip', reason: 'missing' };

  // Duplicate delivery or already handled via max-wait
  if ((state.processedVersion ?? 0) >= msg.version) {
    return { action: 'skip', reason: 'already-processed' };
  }

  // No change since this message: the quiet period is over
  if (state.version === msg.version) {
    return { action: 'process', version: state.version, reason: 'quiet' };
  }

  // Changes keep coming: process anyway once maxWait has passed
  if (state.pendingSince !== undefined && nowMs - state.pendingSince >= maxWaitMs) {
    return { action: 'process', version: state.version, reason: 'max-wait' };
  }

  // A newer message is already on its way and takes over
  return { action: 'skip', reason: 'superseded' };
}
