// src/subject-policy.ts
// Checks whether a SPIFFE identifier (sub claim) is on an allow list.
// A pattern may end with "/*": then every identifier below that path matches.

export function matchesSubject(subject: string, pattern: string): boolean {
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1); // keeps the trailing slash
    return subject.startsWith(prefix) && subject.length > prefix.length;
  }
  return subject === pattern;
}

export function isAllowedSubject(subject: string, patterns: readonly string[]): boolean {
  if (!subject.startsWith('spiffe://')) return false;
  // Reject path tricks such as ".." or double slashes right away
  const path = subject.slice('spiffe://'.length);
  if (path.includes('..') || path.includes('//')) return false;
  return patterns.some((pattern) => matchesSubject(subject, pattern));
}

export function parseAllowedSubjects(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.startsWith('spiffe://'));
}
