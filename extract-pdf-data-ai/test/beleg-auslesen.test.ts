// test/beleg-auslesen.test.ts
import { describe, expect, it } from 'vitest';
import type { ConverseCommand, ConverseCommandOutput } from '@aws-sdk/client-bedrock-runtime';
import { AuslesenFehler, belegAuslesen, type ConverseClient } from '../src/beleg-auslesen.js';

function fakeClient(antwort: Partial<ConverseCommandOutput>) {
  const aufrufe: ConverseCommand[] = [];
  const client: ConverseClient = {
    async send(command) {
      aufrufe.push(command);
      return antwort as ConverseCommandOutput;
    },
  };
  return { client, aufrufe };
}

const pdf = new TextEncoder().encode('%PDF-1.7 test content');

describe('belegAuslesen', () => {
  it('sends the PDF as a document and enforces the JSON Schema', async () => {
    const { client, aufrufe } = fakeClient({
      stopReason: 'end_turn',
      output: { message: { role: 'assistant', content: [{ text: '{"lieferant":"Sonnenfeld Mill"}' }] } },
    });
    await belegAuslesen(client, pdf, 'eu.anthropic.claude-haiku-5-5');

    const input = aufrufe[0].input;
    const inhalt = input.messages?.[0].content ?? [];
    expect(inhalt[0].document?.format).toBe('pdf');
    expect(inhalt[0].document?.name).toBe('Beleg');
    expect(inhalt.some((block) => block.text !== undefined)).toBe(true);
    expect(input.outputConfig?.textFormat?.type).toBe('json_schema');
  });

  it('takes the text block even if a thinking block comes first', async () => {
    const { client } = fakeClient({
      stopReason: 'end_turn',
      output: {
        message: {
          role: 'assistant',
          content: [
            { reasoningContent: { reasoningText: { text: 'I will read the table first.' } } },
            { text: '{"lieferant":"Talblick Dairy"}' },
          ],
        },
      },
    });
    await expect(belegAuslesen(client, pdf, 'test')).resolves.toEqual({ lieferant: 'Talblick Dairy' });
  });

  it('fails with a clear message on a truncated response', async () => {
    const { client } = fakeClient({
      stopReason: 'max_tokens',
      output: { message: { role: 'assistant', content: [{ text: '{"lieferant":"Sonn' }] } },
    });
    await expect(belegAuslesen(client, pdf, 'test')).rejects.toThrow(AuslesenFehler);
  });
});
