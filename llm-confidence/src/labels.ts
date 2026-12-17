// src/labels.ts
// The categories of the fictional bike rental "Radwerk".
export const LABELS = ["booking", "damage", "billing", "other"] as const;

export type Label = (typeof LABELS)[number];

export function isLabel(value: string): value is Label {
  return (LABELS as readonly string[]).includes(value);
}

// Turns the model answer into a label – or null if nothing matches.
export function parseLabel(raw: string): Label | null {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z]/g, "");
  return isLabel(cleaned) ? cleaned : null;
}

export const SYSTEM_PROMPT = `You sort support emails for the bike rental "Radwerk" into exactly one category.
Categories:
- booking: create, change or cancel a reservation, pickup times, availability
- damage: defect, accident, breakdown, theft or loss of a rental bike
- billing: prices, payment, deposit, invoice, refund
- other: everything else, for example praise, questions about tours or opening hours
Reply only with the category name in lowercase.`;
