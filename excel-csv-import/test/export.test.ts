// test/export.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { protectText, toExcelCsv } from '../src/export.ts';

test('starts with a BOM and uses semicolon and CRLF', () => {
  const text = toExcelCsv(['Name', 'Preis'], [['Brötchen', 0.45]]).toString('utf8');
  assert.equal(text, '\uFEFFName;Preis\r\nBrötchen;0,45\r\n');
});

test('defuses formulas at the start of text', () => {
  assert.equal(protectText('=HYPERLINK("https://example.org")'), `'=HYPERLINK("https://example.org")`);
  assert.equal(protectText('@SUMME(A1)'), `'@SUMME(A1)`);
  assert.equal(protectText('Mehl'), 'Mehl');
});

test('numbers stay numbers, even negative ones', () => {
  const text = toExcelCsv(['Wert'], [[-12.5]]).toString('utf8');
  assert.equal(text, '\uFEFFWert\r\n-12,5\r\n');
});
