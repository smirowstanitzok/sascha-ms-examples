// test/bounded-cache.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoundedCache } from '../src/bounded-cache.js';

test('BoundedCache never grows beyond its limit', () => {
  const cache = new BoundedCache<number>(3);
  for (let i = 0; i < 10_000; i++) cache.set(`key-${i}`, i);
  assert.equal(cache.size, 3);
  assert.equal(cache.get('key-0'), undefined);
  assert.equal(cache.get('key-9999'), 9999);
});

test('BoundedCache evicts the least recently used entry', () => {
  const cache = new BoundedCache<string>(2);
  cache.set('a', 'A');
  cache.set('b', 'B');
  cache.get('a'); // a was used recently
  cache.set('c', 'C');
  assert.equal(cache.get('b'), undefined);
  assert.equal(cache.get('a'), 'A');
});
