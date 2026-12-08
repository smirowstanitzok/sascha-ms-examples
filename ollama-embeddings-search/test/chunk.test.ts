// test/chunk.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkMarkdown, splitLong } from '../src/chunk.js';

const NOTE = `# Lambda notes

A short collection about timeouts and memory.

## Choosing the right timeout

The timeout should match the slowest downstream call, plus some headroom.

## Memory and CPU

More memory also means more CPU power.

\`\`\`bash
## this is a comment in code, not a heading
\`\`\`
`;

test('splits at headings and keeps the title', () => {
  const chunks = chunkMarkdown('lambda.md', NOTE);
  assert.deepEqual(chunks.map((c) => c.heading), ['Lambda notes', 'Choosing the right timeout', 'Memory and CPU']);
  assert.ok(chunks.every((c) => c.title === 'Lambda notes'));
  assert.ok(chunks[2].text.includes('## this is a comment'));
});

test('same content gives the same checksum', () => {
  const a = chunkMarkdown('a.md', NOTE);
  const b = chunkMarkdown('b.md', NOTE);
  assert.equal(a[1].hash, b[1].hash);
});

test('splits long sections at paragraph boundaries', () => {
  const text = ['a'.repeat(800), 'b'.repeat(800), 'c'.repeat(800)].join('\n\n');
  const parts = splitLong(text, 1500);
  assert.equal(parts.length, 3);
  assert.ok(parts.every((p) => p.length <= 1500));
});
