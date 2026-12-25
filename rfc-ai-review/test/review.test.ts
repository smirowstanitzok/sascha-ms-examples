// test/review.test.ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { buildUserPrompt, MAX_FINDINGS } from '../src/prompt.js';
import { Review } from '../src/findings.js';
import { verifyQuotes } from '../src/quotes.js';
import { toMarkdown } from '../src/format.js';
import { reviewRfc } from '../src/review-rfc.js';

const rfc = readFileSync('docs/rfcs/0007-rental-status-via-events.md', 'utf8');

const sample: Review = {
  summary: 'Problem and proposal are clear, alternatives and non-goals are still missing.',
  findings: [
    {
      section: 'crosscutting', kind: 'gap', severity: 'medium', quote: '',
      question: 'How does the app authenticate with the WebSocket service?',
    },
    {
      section: 'alternatives', kind: 'gap', severity: 'high',
      quote: 'Raise the polling interval to 30 seconds',
      question: 'Which second alternative did you look at, and what speaks against "do nothing"?',
    },
    {
      section: 'plan', kind: 'unclear', severity: 'low',
      quote: 'The app reloads every 5 minutes',
      question: 'After launch, how will you know the 3 seconds are met?',
    },
  ],
};

describe('Prompt', () => {
  it('puts the RFC before the task', () => {
    const p = buildUserPrompt(rfc);
    expect(p.indexOf('<rfc>')).toBeLessThan(p.indexOf('<task>'));
    expect(p).toContain('RFC-0007');
    expect(p).toContain(`At most ${MAX_FINDINGS} findings`);
  });
});

describe('Schema', () => {
  it('accepts a valid response', () => {
    expect(Review.parse(sample).findings).toHaveLength(3);
  });
  it('rejects additional fields', () => {
    const bad = { ...sample, rewrite: 'I improved the RFC …' };
    expect(() => Review.parse(bad)).toThrow();
  });
});

describe('Quotes', () => {
  it('flags quotes that are not in the RFC', () => {
    const checked = verifyQuotes(rfc, sample.findings);
    expect(checked.map((f) => f.quoteFound)).toEqual([true, true, false]);
  });
});

describe('Markdown', () => {
  it('sorts by severity and warns about invented quotes', () => {
    const md = toMarkdown(rfc, sample);
    const lines = md.split('\n').filter((l) => l.startsWith('- [ ]'));
    expect(lines[0]).toMatch(/Alternatives.*high/);
    expect(lines[2]).toMatch(/Plan.*low/);
    expect(md).toContain('⚠️ Quote not found in the RFC');
  });
  it('reports a clean draft without findings', () => {
    expect(toMarkdown(rfc, { summary: 'Ready.', findings: [] })).toContain('No significant findings');
  });
});

describe('Bedrock call', () => {
  it('sends the schema as a string and validates the response', async () => {
    let sent: any;
    const fake = {
      send: async (cmd: any) => {
        sent = cmd.input;
        return {
          stopReason: 'end_turn',
          output: { message: { role: 'assistant', content: [{ text: JSON.stringify(sample) }] } },
          usage: { inputTokens: 900, outputTokens: 300, totalTokens: 1200 },
        };
      },
    } as unknown as BedrockRuntimeClient;
    const { review } = await reviewRfc(rfc, fake);
    expect(typeof sent.outputConfig.textFormat.structure.jsonSchema.schema).toBe('string');
    expect(review.findings[1]?.section).toBe('alternatives');
  });
  it('fails on a truncated response', async () => {
    const fake = { send: async () => ({ stopReason: 'max_tokens' }) } as unknown as BedrockRuntimeClient;
    await expect(reviewRfc(rfc, fake)).rejects.toThrow(/maxTokens/);
  });
});
