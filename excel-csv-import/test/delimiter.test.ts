// test/delimiter.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDelimiter, readSepHint } from '../src/delimiter.ts';

test('semicolon wins even with commas inside quotes', () => {
  assert.equal(detectDelimiter('"Mehl, Type 550";Preis;Datum'), ';');
});

test('detects comma and tab', () => {
  assert.equal(detectDelimiter('name,price,date'), ',');
  assert.equal(detectDelimiter('name\tprice\tdate'), '\t');
});

test('reads the sep= line', () => {
  assert.equal(readSepHint('sep=;'), ';');
  assert.equal(readSepHint('"sep=,"'), ',');
  assert.equal(readSepHint('Artikelnummer;Preis'), undefined);
});
