// test/import-price-list.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSample } from '../scripts/create-sample.js';
import { importPriceList } from '../src/import-price-list.js';
import { asIsoDate, asNumber } from '../src/cell-value.js';

const dir = mkdtempSync(join(tmpdir(), 'xlsx-'));
const file = join(dir, 'price-list.xlsx');
await createSample(file);

test('reads valid rows including rich text, formula and text values', async () => {
  const { items } = await importPriceList(file);
  assert.deepEqual(items.map((i) => i.sku), ['MH-1001', 'MH-1002', 'MH-1003', 'MH-1004']);
  assert.equal(items[1].name, 'Spelt flour type 630');
  assert.equal(items[2].priceCents, 2240);
  assert.equal(items[2].validFrom, '2027-01-15');
  assert.equal(items[3].priceCents, 1575);
  assert.equal(items[3].organic, true);
});

test('reports faulty rows with their row number', async () => {
  const { errors } = await importPriceList(createReadStream(file));
  assert.deepEqual(errors.map((e) => e.rowNumber), [7, 9, 10]);
  assert.match(errors[0].message, /Invalid price/);
  assert.match(errors[1].message, /Invalid item number/);
  assert.match(errors[2].message, /Duplicate/);
});

test('aborts when the file has too many rows', async () => {
  await assert.rejects(importPriceList(file, 3), /more than 3 data rows/);
});

test('aborts when a column is missing', async () => {
  await assert.rejects(importPriceList(file, 100, 1), /Missing columns/);
});

test('converts Excel serial numbers and German numbers', () => {
  assert.equal(asIsoDate(46402), '2027-01-15');
  assert.equal(asIsoDate('31.02.2027'), null);
  assert.equal(asNumber('1.234,50'), 1234.5);
  assert.equal(asNumber('abc'), null);
});
