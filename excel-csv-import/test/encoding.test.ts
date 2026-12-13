// test/encoding.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { ExcelTextDecoder, sniffEncoding } from '../src/encoding.ts';
import { encodeCp1252 } from '../src/make-sample.ts';

async function decodeInChunks(bytes: Buffer, size: number): Promise<string> {
  const chunks: Buffer[] = [];
  for (let i = 0; i < bytes.length; i += size) chunks.push(bytes.subarray(i, i + size));
  let text = '';
  for await (const part of Readable.from(chunks).pipe(new ExcelTextDecoder())) text += part;
  return text;
}

test('detects UTF-8 by its BOM', () => {
  assert.equal(sniffEncoding(Buffer.from('\uFEFFa;b', 'utf8'), false), 'utf-8');
});

test('detects Windows-1252 from a single umlaut byte', () => {
  assert.equal(sniffEncoding(encodeCp1252('Gültig ab;Preis'), false), 'windows-1252');
});

test('waits while only ASCII has arrived', () => {
  assert.equal(sniffEncoding(Buffer.from('Artikel;Preis'), false), undefined);
  assert.equal(sniffEncoding(Buffer.from('Artikel;Preis'), true), 'utf-8');
});

test('Buffer latin1 breaks the euro sign, TextDecoder does not', () => {
  const bytes = encodeCp1252('Preis in €');
  assert.notEqual(bytes.toString('latin1'), 'Preis in €');
  assert.equal(new TextDecoder('windows-1252').decode(bytes), 'Preis in €');
});

test('decodes Windows-1252 even in 1-byte chunks', async () => {
  const text = 'Bezeichnung;Preis (€)\r\nButter süß;1.084,50\r\n';
  assert.equal(await decodeInChunks(encodeCp1252(text), 1), text);
});

test('decodes UTF-8 when a character is split across two chunks', async () => {
  const text = 'Größe;Maß\r\nÄpfel;Öl\r\n';
  assert.equal(await decodeInChunks(Buffer.from(text, 'utf8'), 1), text);
});

test('reports mixed encoding with a clear error message', async () => {
  const bytes = Buffer.concat([Buffer.from('Größe\r\n', 'utf8'), encodeCp1252('süß\r\n')]);
  await assert.rejects(decodeInChunks(bytes, 4), /mixed encoding/);
});
