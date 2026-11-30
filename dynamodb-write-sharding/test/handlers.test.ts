// test/handlers.test.ts
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import { BatchGetCommand, DynamoDBDocumentClient, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { mockClient } from 'aws-sdk-client-mock';

process.env.TABLE_NAME = 'bandvoting';
process.env.READ_SHARDS = '3';
const { handler: vote } = await import('../src/vote.js');
const { readAllShards } = await import('../src/results.js');

const ddb = mockClient(DynamoDBDocumentClient);
beforeEach(() => ddb.reset());

const event = (body: unknown) =>
  ({ pathParameters: { contestId: 'final' }, body: JSON.stringify(body) }) as unknown as APIGatewayProxyEventV2;

test('a vote is accepted with 201', async () => {
  ddb.on(TransactWriteCommand).resolves({});
  const res = (await vote(event({ bandId: 'the-tuesdays', voterId: 'v-1' }))) as APIGatewayProxyStructuredResultV2;
  assert.equal(res.statusCode, 201);
  const items = ddb.commandCalls(TransactWriteCommand)[0]!.args[0].input.TransactItems!;
  assert.match(String(items[1]!.Update!.Key!.pk), /^VOTES#final#the-tuesdays#\d+$/);
});

test('a second vote by the same voter returns 409', async () => {
  ddb.on(TransactWriteCommand).rejects(
    new TransactionCanceledException({
      message: 'Transaction cancelled',
      $metadata: {},
      CancellationReasons: [{ Code: 'ConditionalCheckFailed' }, { Code: 'None' }],
    }),
  );
  const res = (await vote(event({ bandId: 'the-tuesdays', voterId: 'v-1' }))) as APIGatewayProxyStructuredResultV2;
  assert.equal(res.statusCode, 409);
});

test('invalid input returns 400', async () => {
  const res = (await vote(event({ bandId: 'Bad Band!', voterId: 'v-1' }))) as APIGatewayProxyStructuredResultV2;
  assert.equal(res.statusCode, 400);
});

test('readAllShards sums all shards and retries unprocessed keys', async () => {
  ddb
    .on(BatchGetCommand)
    .resolvesOnce({
      Responses: { bandvoting: [{ votes: 10 }, { votes: 5 }] },
      UnprocessedKeys: { bandvoting: { Keys: [{ pk: 'VOTES#final#the-tuesdays#2', sk: 'COUNTER' }] } },
    })
    .resolvesOnce({ Responses: { bandvoting: [{ votes: 7 }] } });
  assert.equal(await readAllShards('final', 'the-tuesdays'), 22);
  assert.equal(ddb.commandCalls(BatchGetCommand).length, 2);
});
