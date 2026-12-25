// src/prompt.ts
export const MAX_FINDINGS = 7;

export const SYSTEM_PROMPT = `You are an experienced reviewer of technical RFCs in a software team.
You read an RFC draft before humans comment on it. Your goal: find the gaps
that would make the discussion expensive later. You decide nothing and rewrite nothing.`;

export function buildUserPrompt(rfc: string): string {
  // Long document first, the task after it
  return `<rfc>
${rfc.trim()}
</rfc>

<task>
Check the RFC above for these points:
1. Problem: Is it backed up what hurts today, and for whom?
2. Goals and non-goals: Are both present and testable?
3. Proposal: Could someone without background knowledge evaluate the solution?
4. Alternatives: Are there at least two, including "do nothing", each with pros and cons?
5. Risks and open questions: Are they named, and does it say who can resolve them?
6. Cross-cutting concerns: Are security, privacy, operations and cost at least mentioned?
7. Plan: Does it say how the team will know whether the solution works?
Also look for contradictions between sections.
</task>

<rules>
- Do not rewrite the RFC and do not propose your own solutions. The author stays the author.
- Phrase every finding as a question to the author.
- For every finding, quote the affected passage verbatim in "quote". If something is missing entirely, leave "quote" empty.
- At most ${MAX_FINDINGS} findings, most important first. Fewer is fine.
- If you find nothing significant, return an empty list. Do not invent problems.
- Do not judge whether the proposal is good. The team decides that.
- "summary": one or two sentences on how mature the draft is.
</rules>`;
}
