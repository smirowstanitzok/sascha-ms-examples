// test/integration.test.ts
// Runs against the deployed preview environment: API_URL=https://... npm run test:integration
import { test } from 'node:test';
import assert from 'node:assert/strict';

const apiUrl = process.env.API_URL;

test('create a course and find it again', { skip: !apiUrl && 'API_URL is missing' }, async () => {
  const titel = `Test course ${Date.now()}`;
  const created = await fetch(`${apiUrl}/kurse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ titel, plaetze: 8 }),
  });
  assert.equal(created.status, 201);

  const list = await fetch(`${apiUrl}/kurse`);
  assert.equal(list.status, 200);
  const body = (await list.json()) as { kurse: Array<{ titel: string }> };
  assert.ok(body.kurse.some((k) => k.titel === titel));
});

test('invalid input returns 400', { skip: !apiUrl && 'API_URL is missing' }, async () => {
  const res = await fetch(`${apiUrl}/kurse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ titel: '', plaetze: 3 }),
  });
  assert.equal(res.status, 400);
});
