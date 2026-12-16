// src/labels.ts
// The categories our fictional bike rental "Radwerk" sorts support emails into.
export const LABELS = ["booking", "damage", "billing", "other"] as const;

export type Label = (typeof LABELS)[number];

// "invalid" is not a real class: it marks answers
// the model did not return in the expected format.
export type Prediction = Label | "invalid";

export function isLabel(value: string): value is Label {
  return (LABELS as readonly string[]).includes(value);
}
