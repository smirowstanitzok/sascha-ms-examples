// src/parse.ts
import { simpleParser } from 'mailparser';
import type { IncomingMail } from './types.js';

const CONTEXT_PREFIX = 'x-ses-context-';
const MAX_TEXT_LENGTH = 4000;

export async function parseMail(raw: string): Promise<IncomingMail> {
  const mail = await simpleParser(raw);
  const context: Record<string, string> = {};
  for (const [key, value] of mail.headers) {
    if (key.startsWith(CONTEXT_PREFIX)) {
      context[key.slice(CONTEXT_PREFIX.length)] = String(value);
    }
  }
  const conversationId = mail.headers.get('x-ses-conversation-id');
  return {
    from: mail.from?.value[0]?.address?.toLowerCase() ?? '',
    subject: mail.subject ?? '',
    text: stripQuotedText(mail.text ?? ''),
    conversationId: conversationId ? String(conversationId) : undefined,
    context,
  };
}

// Cuts off quoted earlier emails: we only want the new message.
export function stripQuotedText(text: string): string {
  const lines: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*>/.test(line)) break;
    if (/^(Am|On) .+(schrieb|wrote).*:\s*$/.test(line.trim())) break;
    if (/^-{2,}\s*(Ursprüngliche Nachricht|Original Message)/i.test(line.trim())) break;
    lines.push(line);
  }
  return lines.join('\n').trim().slice(0, MAX_TEXT_LENGTH);
}
