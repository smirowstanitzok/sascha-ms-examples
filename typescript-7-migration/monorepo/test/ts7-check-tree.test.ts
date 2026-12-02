// test/ts7-check-tree.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkTree } from '../scripts/ts7-check-tree';

test('reports nothing for the migrated monorepo', () => {
  assert.deepEqual(checkTree('tsconfig.json'), []);
});

test('assigns inherited problems to the base config', () => {
  const groups = checkTree('examples/old-base/tsconfig.json');
  const base = groups.find((g) => g.source.endsWith('old-base/tsconfig.base.json'));
  assert.ok(base);
  assert.deepEqual(base.findings.map((f) => f.option), ['moduleResolution', 'baseUrl', 'types']);
  const app = groups.find((g) => g.source.endsWith('old-base/app/tsconfig.json'));
  assert.deepEqual(app?.findings.map((f) => f.option), ['rootDir']);
});
