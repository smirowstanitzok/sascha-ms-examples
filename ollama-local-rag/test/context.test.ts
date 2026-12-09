// test/context.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContext } from '../src/context.js';
import { checkAnswer, citedInText } from '../src/answer.js';
import type { IndexedChunk } from '../src/store.js';

const chunk = (file: string, heading: string, text: string): IndexedChunk => ({
  id: `${file}#0`, file, title: file, heading, text, hash: 'x', vector: [1, 0],
});

const hits = [
  { item: chunk('dynamodb.md', 'Avoiding duplicate processing', 'attribute_not_exists prevents duplicates.'), score: 0.71 },
  { item: chunk('lambda.md', 'Choosing the right timeout', 'Timeout matching the slowest call.'), score: 0.52 },
];

test('numbers the sources in hit order', () => {
  const { text, sources } = buildContext(hits);
  assert.deepEqual(sources.map((s) => s.n), [1, 2]);
  assert.match(text, /<source n="1" file="dynamodb.md"/);
});

test('keeps to the character budget but always takes the best hit', () => {
  const { sources } = buildContext(hits, 50);
  assert.deepEqual(sources.map((s) => s.file), ['dynamodb.md']);
});

test('finds citations in the text', () => {
  assert.deepEqual(citedInText('Use a condition [1]. See also [1, 2].'), [1, 1, 2]);
});

test('drops invented source numbers', () => {
  const { sources } = buildContext(hits);
  const r = checkAnswer({ answered: true, answer: 'This is how [1] [7].', sources: [7] }, sources);
  assert.deepEqual(r.sources.map((s) => s.n), [1]);
});

test('answer without a valid source is not shown', () => {
  const { sources } = buildContext(hits);
  const r = checkAnswer({ answered: true, answer: 'I just know this.', sources: [] }, sources);
  assert.equal(r.answered, false);
  assert.match(r.answer, /no valid source/);
});
