// test/mode.test.ts
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { chooseModel, handleAlert, nextMode, readState } from '../src/mode';

const MODELS = { large: 'model-large', small: 'model-small' };

test('an alert moves down step by step and stays at "off"', () => {
  assert.equal(nextMode('normal'), 'economy');
  assert.equal(nextMode('economy'), 'off');
  assert.equal(nextMode('off'), 'off');
});

test('a duplicate SNS message changes nothing', () => {
  const start = readState(undefined);
  const first = handleAlert(start, 'message-1', new Date('2026-12-02T10:00:00Z'));
  assert.equal(first.state.mode, 'economy');
  const second = handleAlert(first.state, 'message-1', new Date('2026-12-02T10:01:00Z'));
  assert.equal(second.changed, false);
  assert.equal(second.state.mode, 'economy');
});

test('a broken parameter falls back to "normal"', () => {
  assert.equal(readState('not json').mode, 'normal');
  assert.equal(readState('{"mode":"turbo"}').mode, 'normal');
  assert.equal(readState('{"mode":"economy"}').mode, 'economy');
});

test('the model choice matches the mode', () => {
  assert.deepEqual(chooseModel('normal', MODELS), { modelId: 'model-large', maxTokens: 600 });
  assert.deepEqual(chooseModel('economy', MODELS), { modelId: 'model-small', maxTokens: 250 });
  assert.equal(chooseModel('off', MODELS), undefined);
});
