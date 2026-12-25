// src/findings.ts
import { z } from 'zod';

// The seven sections of the RFC template plus "general" for anything cross-cutting
export const SECTIONS = [
  'problem', 'goals', 'proposal', 'alternatives',
  'risks', 'crosscutting', 'plan', 'general',
] as const;

export const SECTION_LABELS: Record<(typeof SECTIONS)[number], string> = {
  problem: 'Problem',
  goals: 'Goals and non-goals',
  proposal: 'Proposal',
  alternatives: 'Alternatives',
  risks: 'Risks and open questions',
  crosscutting: 'Cross-cutting concerns',
  plan: 'Plan',
  general: 'General',
};

export const Finding = z.object({
  section: z.enum(SECTIONS),
  kind: z.enum(['gap', 'contradiction', 'unclear', 'risk']),
  severity: z.enum(['high', 'medium', 'low']),
  quote: z.string(), // verbatim passage from the RFC, empty if something is missing entirely
  question: z.string(), // question for the author, not a proposed solution
}).strict();

export const Review = z.object({
  findings: z.array(Finding),
  summary: z.string(),
}).strict();

export type Finding = z.infer<typeof Finding>;
export type Review = z.infer<typeof Review>;

// Hand-written JSON Schema for Bedrock structured outputs:
// every object with additionalProperties: false, no length constraints
export const REVIEW_JSON_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          section: { type: 'string', enum: [...SECTIONS] },
          kind: { type: 'string', enum: ['gap', 'contradiction', 'unclear', 'risk'] },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          quote: { type: 'string' },
          question: { type: 'string' },
        },
        required: ['section', 'kind', 'severity', 'quote', 'question'],
        additionalProperties: false,
      },
    },
    summary: { type: 'string' },
  },
  required: ['findings', 'summary'],
  additionalProperties: false,
} as const;
