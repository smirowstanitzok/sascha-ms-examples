// test/csv.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { escapeCsv, loanToCsvRow, reportKey } from '../src/csv.js';

test('escapeCsv quotes fields with semicolons and quotes', () => {
  assert.equal(escapeCsv('Krabat'), 'Krabat');
  assert.equal(escapeCsv('Tea; Coffee'), '"Tea; Coffee"');
  assert.equal(escapeCsv('Der "kleine" Prinz'), '"Der ""kleine"" Prinz"');
});

test('loanToCsvRow leaves returnedAt empty if the book is still on loan', () => {
  const row = loanToCsvRow({ loanId: 'L-1', memberId: 'M-7', title: 'Momo', borrowedAt: '2026-11-03' });
  assert.equal(row, 'L-1;M-7;Momo;2026-11-03;');
});

test('reportKey writes to a different prefix', () => {
  assert.equal(reportKey('loans/2026-11.ndjson'), 'reports/2026-11.csv');
});
