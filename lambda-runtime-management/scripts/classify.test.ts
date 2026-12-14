// scripts/classify.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess } from './classify.ts';

const now = new Date('2026-12-14T09:00:00Z');

test('Auto is always ok', () => {
  const f = assess({ name: 'catalog', packageType: 'Zip', mode: 'Auto', lastModified: '2025-01-01T00:00:00.000+0000' }, 30, now);
  assert.equal(f.level, 'ok');
});

test('FunctionUpdate with an old deployment is a warning', () => {
  const f = assess({ name: 'invoice', packageType: 'Zip', mode: 'FunctionUpdate', lastModified: '2026-10-01T00:00:00.000+0000' }, 30, now);
  assert.equal(f.level, 'warning');
  assert.match(f.text, /no deployment for 74 days/);
});

test('FunctionUpdate with a recent deployment is ok', () => {
  const f = assess({ name: 'search', packageType: 'Zip', mode: 'FunctionUpdate', lastModified: '2026-12-10T00:00:00.000+0000' }, 30, now);
  assert.equal(f.level, 'ok');
});

test('Manual is always a warning', () => {
  const f = assess({ name: 'shipping', packageType: 'Zip', mode: 'Manual', lastModified: '2026-12-13T00:00:00.000+0000' }, 30, now);
  assert.equal(f.level, 'warning');
  assert.match(f.text, /pinned/);
});

test('Container images get a notice', () => {
  const f = assess({ name: 'pdf', packageType: 'Image', lastModified: '2026-12-13T00:00:00.000+0000' }, 30, now);
  assert.equal(f.level, 'notice');
});
