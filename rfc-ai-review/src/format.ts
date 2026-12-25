// src/format.ts
import { SECTION_LABELS, type Review } from './findings.js';
import { verifyQuotes } from './quotes.js';

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 } as const;
const SEVERITY_LABEL = { high: 'high', medium: 'medium', low: 'low' } as const;
const KIND_LABEL = {
  gap: 'Gap', contradiction: 'Contradiction', unclear: 'Unclear', risk: 'Risk',
} as const;

export function toMarkdown(rfc: string, review: Review): string {
  const lines = ['## AI pre-check', '', review.summary, ''];
  if (review.findings.length === 0) {
    lines.push('No significant findings. On to the comment phase.');
    return lines.join('\n');
  }
  const sorted = verifyQuotes(rfc, review.findings).sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  for (const f of sorted) {
    lines.push(
      `- [ ] **${SECTION_LABELS[f.section]}** (${KIND_LABEL[f.kind]}, ${SEVERITY_LABEL[f.severity]}): ${f.question}`,
    );
    if (f.quote) {
      const warn = f.quoteFound ? '' : ' ⚠️ Quote not found in the RFC';
      lines.push(`  > ${f.quote}${warn}`);
    }
  }
  return lines.join('\n');
}
