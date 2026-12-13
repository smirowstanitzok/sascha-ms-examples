// test/import.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { importPriceList } from '../src/import.ts';
import { toExcelCsv } from '../src/export.ts';
import { SAMPLE, encodeCp1252 } from '../src/make-sample.ts';

const chunked = (bytes: Buffer, size: number) => {
  const parts: Buffer[] = [];
  for (let i = 0; i < bytes.length; i += size) parts.push(bytes.subarray(i, i + size));
  return Readable.from(parts);
};

test('imports the Windows-1252 price list', async () => {
  const report = await importPriceList(chunked(encodeCp1252(SAMPLE), 7));
  assert.equal(report.encoding, 'windows-1252');
  assert.equal(report.delimiter, ';');
  assert.equal(report.items.length, 4);
  assert.deepEqual(report.items[2], {
    articleNo: '00920',
    name: 'Butter süß, 10 kg',
    priceCents: 108450,
    validFrom: '2027-02-01',
    minQuantity: 1,
  });
  assert.deepEqual(
    report.rejected.map((r) => r.line),
    [6, 7],
  );
});

test('returns the same result for UTF-8 with BOM', async () => {
  const ansi = await importPriceList(chunked(encodeCp1252(SAMPLE), 64));
  const utf8 = await importPriceList(chunked(Buffer.from('\uFEFF' + SAMPLE, 'utf8'), 64));
  assert.equal(utf8.encoding, 'utf-8');
  assert.deepEqual(utf8.items, ansi.items);
});

test('counts line numbers correctly with a sep= line', async () => {
  const csv = 'sep=,\r\nArtikelnummer,Bezeichnung,Preis,Gültig ab,Mindestmenge\r\n1,Salz,"0,99",01.01.2027,1\r\n2,Zucker,,01.01.2027,1\r\n';
  const report = await importPriceList(Readable.from([Buffer.from(csv, 'utf8')]));
  assert.equal(report.delimiter, ',');
  assert.equal(report.items[0]?.priceCents, 99);
  assert.equal(report.rejected[0]?.line, 4);
});

test('export and import round-trip to the same values', async () => {
  const csv = toExcelCsv(
    ['Artikelnummer', 'Bezeichnung', 'Preis (€)', 'Gültig ab', 'Mindestmenge'],
    [['00412', 'Weizenmehl; Type 550', 18.9, '01.01.2027', 10]],
  );
  const report = await importPriceList(Readable.from([csv]));
  assert.equal(report.items[0]?.name, 'Weizenmehl; Type 550');
  assert.equal(report.items[0]?.priceCents, 1890);
});
