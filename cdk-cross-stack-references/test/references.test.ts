// test/references.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { BakeryApiStack } from '../lib/api-stack';
import { BakeryDataStack } from '../lib/data-stack';

function synth(strength: 'strong' | 'both' | 'weak') {
  const app = new App({
    context: { '@aws-cdk/core:defaultCrossStackReferences': strength },
  });
  const env = { account: '123456789012', region: 'eu-central-1' };
  const data = new BakeryDataStack(app, 'BakeryData', { env });
  const api = new BakeryApiStack(app, 'BakeryApi', {
    env,
    ordersTable: data.ordersTable,
    receiptsBucket: data.receiptsBucket,
  });
  return {
    data: JSON.stringify(Template.fromStack(data).toJSON()),
    api: JSON.stringify(Template.fromStack(api).toJSON()),
  };
}

test('strong: consumer uses Fn::ImportValue', () => {
  const { api } = synth('strong');
  assert.match(api, /Fn::ImportValue/);
});

test('both: consumer reads via Fn::GetStackOutput, exports stay', () => {
  const { data, api } = synth('both');
  assert.doesNotMatch(api, /Fn::ImportValue/);
  assert.match(api, /Fn::GetStackOutput/);
  assert.match(data, /"Export"/);
});

test('weak: no exports left in the data stack', () => {
  const { data, api } = synth('weak');
  assert.doesNotMatch(data, /"Export"/);
  assert.match(api, /Fn::GetStackOutput/);
});
