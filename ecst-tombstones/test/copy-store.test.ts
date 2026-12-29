// test/copy-store.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ConcertState } from '../src/concert-events.js';
import { TOMBSTONE_DAYS, readConcert, saveIfNewer, saveTombstone } from '../src/copy-store.js';
import { FakeTable } from './fake-table.js';

const now = new Date('2027-01-10T12:00:00Z');
const concert = (version: number, title = 'Night of Strings'): ConcertState => ({
  concertId: 'c-42',
  version,
  title,
  startsAt: '2027-03-01T19:30:00Z',
  venue: 'Harbour Hall',
  priceCents: 4900,
  status: 'ON_SALE',
});
const deletion = (version: number) => ({ concertId: 'c-42', version, deletedAt: '2027-01-10T11:59:58Z' });

test('a deletion hides the concert from readers', async () => {
  const table = new FakeTable();
  await saveIfNewer(table, 'copy', concert(3), now.toISOString());
  assert.equal(await saveTombstone(table, 'copy', deletion(4), now), 'saved');
  assert.equal(await readConcert(table, 'copy', 'c-42'), undefined);
});

test('a late update after the deletion does not bring the concert back', async () => {
  const table = new FakeTable();
  await saveIfNewer(table, 'copy', concert(2), now.toISOString());
  await saveTombstone(table, 'copy', deletion(4), now);
  // Version 3 was delayed by retries and arrives after the deletion.
  assert.equal(await saveIfNewer(table, 'copy', concert(3), now.toISOString()), 'ignored');
  assert.equal(await readConcert(table, 'copy', 'c-42'), undefined);
});

test('a deletion that arrives before any update still blocks older versions', async () => {
  const table = new FakeTable();
  assert.equal(await saveTombstone(table, 'copy', deletion(4), now), 'saved');
  assert.equal(await saveIfNewer(table, 'copy', concert(1), now.toISOString()), 'ignored');
  assert.equal(await readConcert(table, 'copy', 'c-42'), undefined);
});

test('a duplicate deletion is ignored', async () => {
  const table = new FakeTable();
  await saveTombstone(table, 'copy', deletion(4), now);
  assert.equal(await saveTombstone(table, 'copy', deletion(4), now), 'ignored');
});

test('an outdated deletion does not remove a newer state', async () => {
  const table = new FakeTable();
  await saveIfNewer(table, 'copy', concert(6, 'Night of Strings (new date)'), now.toISOString());
  assert.equal(await saveTombstone(table, 'copy', deletion(4), now), 'ignored');
  assert.equal((await readConcert(table, 'copy', 'c-42'))?.title, 'Night of Strings (new date)');
});

test('the tombstone carries only ID, version and TTL', async () => {
  const table = new FakeTable();
  await saveTombstone(table, 'copy', deletion(4), now);
  const stored = table.items.get('c-42')!;
  assert.deepEqual(Object.keys(stored).sort(), ['concertId', 'deletedAt', 'deleted', 'expiresAt', 'version'].sort());
  assert.equal(stored.expiresAt, now.getTime() / 1000 + TOMBSTONE_DAYS * 86400);
});

test('without a tombstone a late update brings the concert back', async () => {
  const table = new FakeTable();
  await saveIfNewer(table, 'copy', concert(2), now.toISOString());
  table.items.delete('c-42'); // hard delete in the copy
  assert.equal(await saveIfNewer(table, 'copy', concert(3), now.toISOString()), 'saved');
  assert.equal((await readConcert(table, 'copy', 'c-42'))?.version, 3); // the zombie is back
});
