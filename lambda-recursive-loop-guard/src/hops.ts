// src/hops.ts
// For intended repeats through the same queue: send a counter along
// and cap it hard instead of relying on AWS alone.
export const HOP_ATTRIBUTE = 'hop';
export const MAX_HOPS = 5;

type Attributes = Record<string, { stringValue?: string } | undefined>;

export function currentHop(attributes: Attributes | undefined): number {
  const raw = attributes?.[HOP_ATTRIBUTE]?.stringValue;
  const hop = raw === undefined ? 0 : Number.parseInt(raw, 10);
  return Number.isFinite(hop) && hop >= 0 ? hop : 0;
}

// Returns the next hop number, or null when it is time to stop.
export function nextHop(attributes: Attributes | undefined, max = MAX_HOPS): number | null {
  const next = currentHop(attributes) + 1;
  return next > max ? null : next;
}
