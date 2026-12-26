// src/isbn.ts
// Removes hyphens and spaces and upper-cases the check digit X
export function normalizeIsbn(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}
