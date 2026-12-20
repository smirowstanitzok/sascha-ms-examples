// test/hops.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentHop, nextHop } from '../src/hops.ts';

test('without an attribute counting starts at 0', () => {
  assert.equal(currentHop(undefined), 0);
  assert.equal(nextHop({}), 1);
});

test('counter is incremented', () => {
  assert.equal(nextHop({ hop: { stringValue: '3' } }), 4);
});

test('stops after the limit', () => {
  assert.equal(nextHop({ hop: { stringValue: '5' } }), null);
});

test('broken values count as 0', () => {
  assert.equal(currentHop({ hop: { stringValue: 'abc' } }), 0);
});
