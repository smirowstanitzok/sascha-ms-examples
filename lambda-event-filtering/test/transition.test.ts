// test/transition.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DynamoDBRecord } from 'aws-lambda';
import { isTransitionTo } from '../src/transition.ts';

const rec = (eventName: 'INSERT' | 'MODIFY' | 'REMOVE', before?: string, after?: string): DynamoDBRecord => ({
  eventName,
  dynamodb: {
    Keys: { orderId: { S: 'o-1' } },
    OldImage: before ? { status: { S: before } } : undefined,
    NewImage: after ? { status: { S: after } } : undefined,
  },
});

test('PAID -> SHIPPED is a transition', () => {
  assert.equal(isTransitionTo(rec('MODIFY', 'PAID', 'SHIPPED'), 'SHIPPED'), true);
});

test('SHIPPED -> SHIPPED (e.g. tracking number added) is not a transition', () => {
  assert.equal(isTransitionTo(rec('MODIFY', 'SHIPPED', 'SHIPPED'), 'SHIPPED'), false);
});

test('new item with SHIPPED counts as a transition', () => {
  assert.equal(isTransitionTo(rec('INSERT', undefined, 'SHIPPED'), 'SHIPPED'), true);
});

test('REMOVE never counts', () => {
  assert.equal(isTransitionTo(rec('REMOVE', 'SHIPPED', undefined), 'SHIPPED'), false);
});
