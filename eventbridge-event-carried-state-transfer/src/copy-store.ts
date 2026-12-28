// src/copy-store.ts
// Local copy in the booking service: only writes if the event is newer.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { ConcertState } from './concert-event.js';

export type SaveResult = 'saved' | 'ignored';

export async function saveIfNewer(
  ddb: Pick<DynamoDBDocumentClient, 'send'>,
  tableName: string,
  state: ConcertState,
  receivedAt: string,
): Promise<SaveResult> {
  try {
    await ddb.send(
      new PutCommand({
        TableName: tableName,
        Item: { ...state, receivedAt },
        // New concert or a higher version than the stored one
        ConditionExpression: 'attribute_not_exists(concertId) OR #v < :v',
        ExpressionAttributeNames: { '#v': 'version' },
        ExpressionAttributeValues: { ':v': state.version },
      }),
    );
    return 'saved';
  } catch (error) {
    // Duplicate or outdated event: the copy already has this or a newer state.
    if (error instanceof ConditionalCheckFailedException) return 'ignored';
    throw error;
  }
}
