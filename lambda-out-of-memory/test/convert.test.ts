// test/convert.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PassThrough, Readable } from 'node:stream';
import { text } from 'node:stream/consumers';
import { convertLoans } from '../src/convert.js';

test('convertLoans turns NDJSON into CSV and skips empty lines', async () => {
  const input = Readable.from([
    '{"loanId":"L-1","memberId":"M-1","title":"Momo","borrowedAt":"2026-11-01"}\n',
    '\n',
    '{"loanId":"L-2","memberId":"M-2","title":"Tea; Coffee","borrowedAt":"2026-11-02","returnedAt":"2026-11-20"}\n',
  ]);
  const output = new PassThrough();
  const resultPromise = text(output);
  const rows = await convertLoans(input, output);
  assert.equal(rows, 2);
  assert.equal(
    await resultPromise,
    'loanId;memberId;title;borrowedAt;returnedAt\nL-1;M-1;Momo;2026-11-01;\nL-2;M-2;"Tea; Coffee";2026-11-02;2026-11-20\n',
  );
});

test('convertLoans rejects invalid JSON', async () => {
  const output = new PassThrough();
  output.resume();
  await assert.rejects(convertLoans(Readable.from(['{broken\n']), output), SyntaxError);
});
