// test/status-filter.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusChangedTo, toFilterCriteria } from '../src/status-filter.ts';

test('builds one pattern for INSERT and one for MODIFY', () => {
  const patterns = statusChangedTo('SHIPPED');
  assert.equal(patterns.length, 2);
  assert.deepEqual(patterns[0].eventName, ['INSERT']);
  assert.deepEqual(patterns[1].eventName, ['MODIFY']);
});

test('MODIFY pattern excludes records where the status stays the same', () => {
  const modify = statusChangedTo('SHIPPED')[1] as any;
  assert.deepEqual(modify.dynamodb.OldImage.status.S, [{ 'anything-but': ['SHIPPED'] }]);
});

test('API format contains patterns as JSON strings', () => {
  const criteria = toFilterCriteria(statusChangedTo('SHIPPED'));
  assert.equal(typeof criteria.Filters[0].Pattern, 'string');
  assert.match(criteria.Filters[1].Pattern, /anything-but/);
});
