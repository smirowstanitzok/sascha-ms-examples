// test/parse.test.ts
import { describe, expect, it } from 'vitest';
import { parseMail } from '../src/parse.js';

const raw = [
  'From: Mia <Mia@Example.org>',
  'To: hello@replies.radhafen.example',
  'Subject: Re: Your booking',
  'X-SES-CONVERSATION-ID: conv-123',
  'X-SES-CONTEXT-TURN: 2',
  'X-SES-CONTEXT-HANDOFF: human',
  'Content-Type: text/plain; charset=utf-8',
  '',
  'When can I pick up the bike?',
  '',
  'On Apr 12, 2027, at 10:00, Radhafen wrote:',
  '> Your booking RAD-1042 is confirmed.',
].join('\r\n');

describe('parseMail', () => {
  it('reads sender, context and only the new message', async () => {
    const mail = await parseMail(raw);
    expect(mail.from).toBe('mia@example.org');
    expect(mail.conversationId).toBe('conv-123');
    expect(mail.context).toEqual({ turn: '2', handoff: 'human' });
    expect(mail.text).toBe('When can I pick up the bike?');
  });
});
