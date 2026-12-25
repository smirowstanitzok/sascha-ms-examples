// src/quotes.ts
import type { Finding } from './findings.js';

const normalize = (s: string) =>
  s.toLowerCase().replace(/[„“”"'’]/g, '"').replace(/\s+/g, ' ').trim();

// Checks whether a quote really appears in the RFC. Invented quotes are not dropped,
// but flagged, so the author reads them with care.
export function verifyQuotes(rfc: string, findings: Finding[]) {
  const haystack = normalize(rfc);
  return findings.map((f) => ({
    ...f,
    quoteFound: f.quote.trim() === '' || haystack.includes(normalize(f.quote)),
  }));
}
