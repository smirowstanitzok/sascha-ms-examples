// test/order-shipped.test.ts
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBClient, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import type { DynamoDBStreamEvent } from 'aws-lambda';
import { handler } from '../src/order-shipped.ts';

const ddbMock = mockClient(DynamoDBClient);
const ebMock = mockClient(EventBridgeClient);

beforeEach(() => {
  ddbMock.reset();
  ebMock.reset();
  ebMock.on(PutEventsCommand).resolves({ FailedEntryCount: 0, Entries: [{ EventId: 'e-1' }] });
  ddbMock.on(UpdateItemCommand).resolves({});
});

const streamEvent = (before: string, after: string): DynamoDBStreamEvent => ({
  Records: [{
    eventName: 'MODIFY',
    dynamodb: {
      SequenceNumber: '100',
      Keys: { orderId: { S: 'o-42' } },
      OldImage: { orderId: { S: 'o-42' }, status: { S: before } },
      NewImage: { orderId: { S: 'o-42' }, status: { S: after }, customerEmail: { S: 'reader@example.com' } },
    },
  }],
});

test('publishes OrderShipped exactly once for PAID -> SHIPPED', async () => {
  const res = await handler(streamEvent('PAID', 'SHIPPED'));
  assert.deepEqual(res.batchItemFailures, []);
  const calls = ebMock.commandCalls(PutEventsCommand);
  assert.equal(calls.length, 1);
  const detail = JSON.parse(calls[0].args[0].input.Entries![0].Detail!);
  assert.equal(detail.idempotencyKey, 'o-42#SHIPPED');
  assert.equal(ddbMock.commandCalls(UpdateItemCommand).length, 1);
});

test('ignores records that slipped through without a status change', async () => {
  await handler(streamEvent('SHIPPED', 'SHIPPED'));
  assert.equal(ebMock.commandCalls(PutEventsCommand).length, 0);
});

test('reports the record as failed when EventBridge is down', async () => {
  ebMock.on(PutEventsCommand).rejects(new Error('ServiceUnavailable'));
  const res = await handler(streamEvent('PAID', 'SHIPPED'));
  assert.deepEqual(res.batchItemFailures, [{ itemIdentifier: '100' }]);
});
