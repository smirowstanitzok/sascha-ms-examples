// src/record-change.ts
// Accepts every catalog change, increments the version and schedules a delayed check.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import type { EventBridgeEvent } from 'aws-lambda';
import type { DebounceMessage } from './debounce.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sqs = new SQSClient({});

const TABLE = process.env.TABLE_NAME!;
const QUEUE_URL = process.env.QUEUE_URL!;
const QUIET_SECONDS = Number(process.env.QUIET_SECONDS ?? '30');

interface BookChanged {
  bookId: string;
  field: string;
}

export async function handler(event: EventBridgeEvent<'BookChanged', BookChanged>) {
  const { bookId } = event.detail;
  const now = Date.now();

  // Atomic counter: every change gets its own unique version
  const result = await ddb.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { pk: `BOOK#${bookId}` },
      UpdateExpression:
        'ADD #v :one SET pendingSince = if_not_exists(pendingSince, :now), lastChangeAt = :now',
      ExpressionAttributeNames: { '#v': 'version' },
      ExpressionAttributeValues: { ':one': 1, ':now': now },
      ReturnValues: 'UPDATED_NEW',
    }),
  );

  const message: DebounceMessage = { bookId, version: result.Attributes!.version as number };

  // The message only becomes visible after the quiet period (max. 900 seconds)
  await sqs.send(
    new SendMessageCommand({
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify(message),
      DelaySeconds: QUIET_SECONDS,
    }),
  );

  console.log(JSON.stringify({ msg: 'change recorded', bookId, version: message.version }));
}
