// test/values.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excelSerialToIsoDate, parseGermanDate, parseGermanNumber, restoreLeadingZeros } from '../src/values.ts';

test('reads German numbers', () => {
  assert.equal(parseGermanNumber('1.084,50'), 1084.5);
  assert.equal(parseGermanNumber('18,90 €'), 18.9);
  assert.equal(parseGermanNumber('-2,5'), -2.5);
  assert.equal(parseGermanNumber('1\u202f234,5'), 1234.5);
  assert.equal(parseGermanNumber('1.200'), 1200);
});

test('rejects ambiguous or English numbers', () => {
  assert.equal(parseGermanNumber('12.5'), undefined);
  assert.equal(parseGermanNumber('1,234.56'), undefined);
  assert.equal(parseGermanNumber('abc'), undefined);
  assert.equal(parseGermanNumber(''), undefined);
});

test('reads German dates and rejects impossible ones', () => {
  assert.equal(parseGermanDate('1.2.2027'), '2027-02-01');
  assert.equal(parseGermanDate('29.02.2028'), '2028-02-29');
  assert.equal(parseGermanDate('31.02.2027'), undefined);
  assert.equal(parseGermanDate('2027-01-01'), undefined);
});

test('converts Excel serial numbers', () => {
  assert.equal(excelSerialToIsoDate(45658), '2025-01-01');
  assert.equal(parseGermanDate('46388'), '2027-01-01');
  assert.equal(excelSerialToIsoDate(61), '1900-03-01');
});

test('restores leading zeros', () => {
  assert.equal(restoreLeadingZeros('412', 5), '00412');
  assert.equal(restoreLeadingZeros('00412', 5), '00412');
  assert.equal(restoreLeadingZeros('A-12', 5), 'A-12');
});
