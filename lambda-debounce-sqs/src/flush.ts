// src/flush.ts
// After the quiet period, checks whether anything newer arrived and processes only the latest version.
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { decide, type DebounceMessage, type DebounceState } from './debounce.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.TABLE_NAME!;
const MAX_WAIT_MS = Number(process.env.MAX_WAIT_SECONDS ?? '300') * 1000;

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      await handleRecord(record);
    } catch (err) {
      console.error(JSON.stringify({ msg: 'error', messageId: record.messageId, err: String(err) }));
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
}

async function handleRecord(record: SQSRecord) {
  const msg = JSON.parse(record.body) as DebounceMessage;
  const key = { pk: `BOOK#${msg.bookId}` };

  // Read strongly consistent, otherwise the function might see an outdated version
  const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: key, ConsistentRead: true }));
  const decision = decide(Item as DebounceState | undefined, msg, Date.now(), MAX_WAIT_MS);

  if (decision.action === 'skip') {
    console.log(JSON.stringify({ msg: 'skipped', bookId: msg.bookId, version: msg.version, reason: decision.reason }));
    return;
  }

  // The actual, expensive work: only hinted at here
  await updateSearchIndex(msg.bookId);

  try {
    // If nothing new arrived in the meantime, the book is "quiet" again
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: key,
        UpdateExpression: 'SET processedVersion = :v REMOVE pendingSince',
        ConditionExpression: '#v = :v',
        ExpressionAttributeNames: { '#v': 'version' },
        ExpressionAttributeValues: { ':v': decision.version },
      }),
    );
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
    // A new change arrived during processing: restart the waiting window from now
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: key,
        UpdateExpression: 'SET processedVersion = :v, pendingSince = :now',
        ExpressionAttributeValues: { ':v': decision.version, ':now': Date.now() },
      }),
    );
  }

  console.log(JSON.stringify({ msg: 'processed', bookId: msg.bookId, version: decision.version, reason: decision.reason }));
}

async function updateSearchIndex(bookId: string) {
  // Example: write the book to the search index again or notify partners via webhook
  console.log(JSON.stringify({ msg: 'search index updated', bookId }));
}
