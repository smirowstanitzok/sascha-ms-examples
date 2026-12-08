// test/rental-return.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runStateMachine } from '../src/asl-runner.ts';

const definition = JSON.parse(readFileSync(new URL('../statemachine/rental-return.asl.json', import.meta.url), 'utf8'));
const savedOk = { SaveInvoice: { result: {} } };

const rental = {
  rentalId: 'R-1001',
  customer: { tier: 'member' },
  bike: { type: 'ebike' },
  startedAt: '2026-12-08T09:20:30Z',
  returnedAt: '2026-12-08T10:00:00Z',
  extras: [{ name: 'helmet', priceCents: 200 }],
};

test('member pays from minute 16 on, extras are added', async () => {
  const run = await runStateMachine(definition, rental, { mocks: savedOk, substitutions: { InvoiceTable: 'invoices' } });
  assert.equal(run.status, 'SUCCEEDED');
  // 40 minutes started, 15 free, 25 minutes x 25 cents + 200 cents helmet
  assert.deepEqual(run.output, { rentalId: 'R-1001', totalCents: 825, status: 'BILLED' });
  assert.deepEqual(run.path, ['PrepareRental', 'CalculatePrice', 'CheckDamage', 'SaveInvoice']);
});

test('a single extra still becomes a DynamoDB list', async () => {
  const run = await runStateMachine(definition, rental, { mocks: savedOk, substitutions: { InvoiceTable: 'invoices' } });
  assert.deepEqual(run.taskArguments.SaveInvoice, {
    TableName: 'invoices',
    Item: {
      pk: { S: 'RENTAL#R-1001' },
      totalCents: { N: '825' },
      status: { S: 'BILLED' },
      extras: { L: [{ S: 'helmet' }] },
      billedAt: { S: (run.taskArguments.SaveInvoice as any).Item.billedAt.S },
    },
  });
});

test('no extras: sum is 0 instead of "no value"', async () => {
  const run = await runStateMachine(definition, { ...rental, extras: [] }, { mocks: savedOk });
  assert.equal(run.status, 'SUCCEEDED');
  assert.equal((run.output as any).totalCents, 625);
});

test('damage leads to review', async () => {
  const run = await runStateMachine(definition, { ...rental, damageReported: true }, { mocks: savedOk });
  assert.equal((run.output as any).status, 'REVIEW');
  assert.ok(run.path.includes('MarkForReview'));
});

test('unknown bike type fails with States.QueryEvaluationError', async () => {
  const run = await runStateMachine(definition, { ...rental, bike: { type: 'cargo' } }, { mocks: savedOk });
  assert.equal(run.status, 'FAILED');
  assert.match(run.error ?? '', /States\.QueryEvaluationError/);
});

test('DynamoDB error is caught and marked as FAILED', async () => {
  const run = await runStateMachine(definition, rental, {
    mocks: { SaveInvoice: { error: 'States.TaskFailed' } },
  });
  assert.equal(run.status, 'SUCCEEDED');
  assert.deepEqual(run.output, { rentalId: 'R-1001', status: 'FAILED', error: 'States.TaskFailed' });
});
