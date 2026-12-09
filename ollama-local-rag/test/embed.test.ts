// test/embed.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { asDocument, asQuery, embedAll } from '../src/embed.js';

// Fake for /api/embed: returns one vector with 8 values per text
function fakeOllama() {
  const requests: any[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = JSON.parse(body);
      requests.push({ path: req.url, ...json });
      const inputs: string[] = Array.isArray(json.input) ? json.input : [json.input];
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        model: json.model,
        embeddings: inputs.map((t) => Array.from({ length: 8 }, (_, i) => (t.length % (i + 2)) + 1)),
        total_duration: 1, load_duration: 1, prompt_eval_count: inputs.length,
      }));
    });
  });
  return new Promise<{ url: string; requests: any[]; close: () => void }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ url: `http://127.0.0.1:${port}`, requests, close: () => server.close() });
    });
  });
}

test('sends texts in batches to /api/embed and shortens the vectors', async () => {
  const srv = await fakeOllama();
  try {
    const texts = Array.from({ length: 5 }, (_, i) => asDocument('Note', `Section ${i}`));
    const vectors = await embedAll(texts, { host: srv.url, model: 'embeddinggemma', dims: 4, batchSize: 2 });
    assert.equal(vectors.length, 5);
    assert.ok(vectors.every((v) => v.length === 4));
    assert.ok(vectors.every((v) => Math.abs(Math.hypot(...v) - 1) < 1e-9));
    assert.equal(srv.requests.length, 3); // 2 + 2 + 1
    assert.equal(srv.requests[0].path, '/api/embed');
    assert.equal(srv.requests[0].truncate, false);
  } finally {
    srv.close();
  }
});

test('prefixes for query and document', () => {
  assert.equal(asQuery('Timeout?'), 'task: search result | query: Timeout?');
  assert.equal(asDocument('', 'Text'), 'title: none | text: Text');
});
