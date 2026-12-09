// test/answer.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { answerQuestion, NO_SOURCES, type RagConfig } from '../src/answer.js';
import type { NoteIndex } from '../src/store.js';

// Mini vocabulary instead of a real model: each axis stands for one topic
const TOPICS = [/duplicate|twice/i, /timeout/i, /retro/i, /kubernetes/i];
const fakeVector = (text: string) => TOPICS.map((re) => (re.test(text) ? 1 : 0.01));

// Fake for /api/embed and /api/chat
async function fakeOllama(chatReply: object) {
  const chats: any[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = JSON.parse(body);
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/api/embed') {
        const inputs: string[] = Array.isArray(json.input) ? json.input : [json.input];
        res.end(JSON.stringify({ model: json.model, embeddings: inputs.map(fakeVector) }));
        return;
      }
      chats.push(json);
      res.end(JSON.stringify({
        model: json.model, created_at: new Date().toISOString(), done: true, done_reason: 'stop',
        message: { role: 'assistant', content: JSON.stringify(chatReply) },
      }));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, chats, close: () => server.close() };
}

const index: NoteIndex = {
  model: 'embeddinggemma', dims: 4, createdAt: '2026-12-09T00:00:00Z',
  chunks: [
    { id: 'dynamodb.md#1', file: 'dynamodb.md', title: 'DynamoDB', heading: 'Avoiding duplicate processing',
      text: 'attribute_not_exists makes sure an order is only created once.', hash: 'a', vector: fakeVector('twice') },
    { id: 'team.md#1', file: 'team.md', title: 'Team', heading: 'Keeping retros short',
      text: 'A retro does not have to take two hours.', hash: 'b', vector: fakeVector('retro') },
  ],
};

const config = (host: string): RagConfig => ({
  embed: { host, model: 'embeddinggemma', dims: 4, batchSize: 16 },
  chatModel: 'qwen3.5:4b', k: 4, minScore: 0.35, numCtx: 8192,
});

test('answers with a source and sends schema and context to /api/chat', async () => {
  const srv = await fakeOllama({ answered: true, answer: 'With a conditional write [1].', sources: [1] });
  try {
    const r = await answerQuestion('How do I prevent duplicate orders?', index, config(srv.url));
    assert.equal(r.answered, true);
    assert.deepEqual(r.sources.map((s) => s.file), ['dynamodb.md']);
    assert.equal(srv.chats.length, 1);
    assert.equal(srv.chats[0].format.type, 'object');
    assert.equal(srv.chats[0].think, false);
    assert.equal(srv.chats[0].options.num_ctx, 8192);
    assert.match(srv.chats[0].messages[1].content, /<source n="1" file="dynamodb.md"/);
    assert.doesNotMatch(srv.chats[0].messages[1].content, /team.md/);
  } finally {
    srv.close();
  }
});

test('does not call the chat model when no section matches', async () => {
  const srv = await fakeOllama({ answered: true, answer: 'made up', sources: [1] });
  try {
    const r = await answerQuestion('Which Kubernetes version do we use?', index, config(srv.url));
    assert.equal(r.answered, false);
    assert.equal(r.answer, NO_SOURCES);
    assert.equal(srv.chats.length, 0);
  } finally {
    srv.close();
  }
});

test('broken JSON from the model leads to a clear error', async () => {
  const srv = await fakeOllama({ answer: 42 });
  try {
    await assert.rejects(() => answerQuestion('How do I prevent duplicate orders?', index, config(srv.url)));
  } finally {
    srv.close();
  }
});
