// test/sharding.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  allCounterKeys,
  calculatedShard,
  chunk,
  randomShard,
  shardCountFor,
  sumVotes,
} from '../src/sharding.js';

test('shardCountFor: 5,000 votes/s in a transaction need 20 shards', () => {
  assert.equal(shardCountFor(5000, 2, 0.5), 20);
  assert.equal(shardCountFor(400), 1);
  assert.equal(shardCountFor(0), 1);
});

test('randomShard stays within range', () => {
  assert.equal(randomShard(8, () => 0), 0);
  assert.equal(randomShard(8, () => 0.999999), 7);
  assert.throws(() => randomShard(0), /invalid shard count/);
});

test('random shards are spread roughly evenly', () => {
  const hits = new Array<number>(10).fill(0);
  for (let i = 0; i < 100_000; i++) hits[randomShard(10)]! += 1;
  for (const h of hits) assert.ok(h > 9_000 && h < 11_000, `shard got ${h} hits`);
});

test('calculatedShard is stable for the same value', () => {
  assert.equal(calculatedShard('order-4711', 16), calculatedShard('order-4711', 16));
  assert.ok(calculatedShard('order-4711', 16) < 16);
});

test('allCounterKeys builds one key per shard', () => {
  const keys = allCounterKeys('final', 'the-tuesdays', 3);
  assert.deepEqual(keys.map((k) => k.pk), [
    'VOTES#final#the-tuesdays#0',
    'VOTES#final#the-tuesdays#1',
    'VOTES#final#the-tuesdays#2',
  ]);
});

test('sumVotes ignores missing shards', () => {
  assert.equal(sumVotes([{ votes: 3 }, {}, { votes: 4 }]), 7);
});

test('chunk splits into batches of 100', () => {
  assert.deepEqual(chunk([...Array(250).keys()], 100).map((c) => c.length), [100, 100, 50]);
});
