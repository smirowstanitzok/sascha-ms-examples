// src/metadata.ts
export type Feature = 'damage-report' | 'customer-chat';

export interface CallContext {
  feature: Feature;
  team: string;
  environment: string;
  // Model family for the cost calculation later on, e.g. "claude-haiku-4-5"
  model: string;
  // Internal, pseudonymous ID – never email addresses or names
  userRef?: string;
  traceId?: string;
}

// Limits according to the Bedrock documentation: 16 entries, 256 characters each
const MAX_ENTRIES = 16;
const MAX_LENGTH = 256;
// Deliberately stricter than needed: letters, digits and a few punctuation marks
const SAFE_VALUE = /^[A-Za-z0-9 _.:\/=+-]+$/;

export function buildRequestMetadata(ctx: CallContext): Record<string, string> {
  const raw: Record<string, string | undefined> = {
    team: ctx.team,
    feature: ctx.feature,
    environment: ctx.environment,
    model: ctx.model,
    user_ref: ctx.userRef,
    trace_id: ctx.traceId,
  };

  const entries = Object.entries(raw).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '',
  );

  if (entries.length > MAX_ENTRIES) {
    throw new Error(`Too many metadata entries: ${entries.length} instead of at most ${MAX_ENTRIES}`);
  }
  for (const [key, value] of entries) {
    if (key.length > MAX_LENGTH || value.length > MAX_LENGTH) {
      throw new Error(`Metadata entry too long: ${key}`);
    }
    if (!SAFE_VALUE.test(value)) {
      throw new Error(`Invalid character in metadata entry: ${key}`);
    }
  }
  return Object.fromEntries(entries);
}
