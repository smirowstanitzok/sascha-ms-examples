// src/ids.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { v7 as uuidv7 } from 'uuid';
import { newLoanId, newUlid, timestampOfUlid, timestampOfUuidV7, uuidV7Bounds } from './ids.js';

// Compare like DynamoDB does: byte by byte in UTF-8
const byBytes = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b));

test('UUIDv7 values from one Lambda instance are strictly ascending', () => {
  const ids = Array.from({ length: 10_000 }, () => newLoanId());
  const sorted = [...ids].sort(byBytes);
  assert.deepEqual(sorted, ids);
  assert.equal(new Set(ids).size, ids.length);
});

test('ULIDs from the monotonic factory are strictly ascending as well', () => {
  const ids = Array.from({ length: 10_000 }, () => newUlid());
  assert.deepEqual([...ids].sort(byBytes), ids);
});

test('the timestamp can be read back from both formats', () => {
  const before = Date.now();
  const uuid = newLoanId();
  const ulid = newUlid();
  const after = Date.now();
  for (const ts of [timestampOfUuidV7(uuid), timestampOfUlid(ulid)]) {
    assert.ok(ts >= before && ts <= after + 1, `timestamp ${ts} outside the window`);
  }
});

test('the RFC 9562 test vector yields the expected timestamp', () => {
  const ts = timestampOfUuidV7('017f22e2-79b0-7cc3-98c4-dc0c0c07398f');
  assert.equal(new Date(ts).toISOString(), '2022-02-22T19:22:22.000Z');
});

test('time range bounds include exactly the matching IDs', () => {
  const day = Date.UTC(2026, 11, 24);
  const inside = uuidv7({ msecs: day + 12 * 3600_000 });
  const first = uuidv7({ msecs: day });
  const before = uuidv7({ msecs: day - 1 });
  const after = uuidv7({ msecs: day + 86_400_000 });
  const { lower, upper } = uuidV7Bounds(new Date(day), new Date(day + 86_399_999));
  const between = (id: string) => byBytes(id, lower) >= 0 && byBytes(id, upper) <= 0;
  assert.equal(between(inside), true);
  assert.equal(between(first), true);
  assert.equal(between(before), false);
  assert.equal(between(after), false);
});

test('mixing upper and lower case breaks the sort order', () => {
  const older = uuidv7({ msecs: 0x019b_5a00_0000 });
  const newer = uuidv7({ msecs: 0x019b_5c00_0000 });
  assert.deepEqual([newer, older].sort(byBytes), [older, newer]);
  // If the newer ID arrives in uppercase, it suddenly sorts first
  assert.deepEqual([older, newer.toUpperCase()].sort(byBytes), [newer.toUpperCase(), older]);
});

test('random version 4 IDs carry no time order', () => {
  assert.throws(() => timestampOfUuidV7(crypto.randomUUID()), /Not a valid UUIDv7/);
});
