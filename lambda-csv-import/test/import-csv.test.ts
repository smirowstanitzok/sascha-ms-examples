// test/import-csv.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { importCsv, toMediaItem } from '../src/import-csv.ts';
import { createDynamoWriter, type MediaItem } from '../src/batch-writer.ts';

const header = 'isbn,title,author,year,copies\n';
const line = (i: number) => `978${String(i).padStart(10, '0')},Book ${i},Author ${i},2020,${i % 5}\n`;

function collectingWriter() {
  const batches: MediaItem[][] = [];
  return { batches, writer: { write: async (items: MediaItem[]) => { batches.push(items); } } };
}

test('writes valid rows in batches of 25', async () => {
  const csv = header + Array.from({ length: 60 }, (_, i) => line(i)).join('');
  const { batches, writer } = collectingWriter();
  const result = await importCsv(Readable.from([csv]), writer);
  assert.deepEqual(batches.map((b) => b.length), [25, 25, 10]);
  assert.equal(result.written, 60);
  assert.equal(result.invalid, 0);
});

test('handles BOM, empty lines and an upper-case header', async () => {
  const csv = '\uFEFFISBN, Title ,Author,Year,Copies\n\n978-3-16-148410-0,A Book,Ada,1999,3\n\n';
  const { batches, writer } = collectingWriter();
  const result = await importCsv(Readable.from([csv]), writer);
  assert.equal(result.written, 1);
  assert.deepEqual(batches[0][0], { isbn: '9783161484100', title: 'A Book', author: 'Ada', year: 1999, copies: 3 });
});

test('counts invalid rows with their line number', async () => {
  const csv = header + line(1) + 'abc,Broken,X,2020,1\n' + line(2) + '9780000000003,,X,2020,1\n';
  const { writer } = collectingWriter();
  const result = await importCsv(Readable.from([csv]), writer);
  assert.equal(result.written, 2);
  assert.equal(result.invalid, 2);
  assert.deepEqual(result.errors, ['Line 3: invalid ISBN "abc"', 'Line 5: title missing']);
});

test('works when the stream arrives in small chunks', async () => {
  const csv = header + Array.from({ length: 30 }, (_, i) => line(i)).join('');
  const chunks = csv.match(/.{1,7}/gs) ?? [];
  const { writer } = collectingWriter();
  const result = await importCsv(Readable.from(chunks), writer);
  assert.equal(result.written, 30);
});

test('stops when the signal fires', async () => {
  const csv = header + Array.from({ length: 100 }, (_, i) => line(i)).join('');
  const abort = new AbortController();
  const writer = { write: async () => { abort.abort(new Error('Time is up')); } };
  await assert.rejects(importCsv(Readable.from([csv]), writer, { signal: abort.signal }), /Time is up/);
});

test('toMediaItem rejects negative copies', () => {
  assert.equal(toMediaItem({ isbn: '9780000000003', title: 'A', year: '2001', copies: '-1' }), 'invalid copies "-1"');
});

test('writer retries unprocessed items', async () => {
  let calls = 0;
  const client = {
    send: async (command: any) => {
      calls++;
      const requests = command.input.RequestItems.Media;
      // On the first call the last item is left over (as with throttling).
      return calls === 1 ? { UnprocessedItems: { Media: requests.slice(-1) } } : {};
    },
  };
  const writer = createDynamoWriter(client as any, 'Media');
  const item = { isbn: '9780000000003', title: 'A', author: '', year: 2001, copies: 1 };
  await writer.write([item, { ...item, isbn: '9780000000004' }]);
  assert.equal(calls, 2);
});
