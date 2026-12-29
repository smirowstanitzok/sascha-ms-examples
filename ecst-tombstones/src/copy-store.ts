// src/copy-store.ts
// Local copy in the booking service, now with tombstones.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { ConcertDeleted, ConcertState } from './concert-events.js';

type Db = Pick<DynamoDBDocumentClient, 'send'>;
export type SaveResult = 'saved' | 'ignored';

// Longer than the longest path a late event can take (retries, DLQ, redrive).
export const TOMBSTONE_DAYS = 21;

export interface Tombstone {
  concertId: string;
  version: number;
  deleted: true;
  deletedAt: string;
  expiresAt: number; // epoch seconds, TTL attribute of the table
}

export type CopyItem = (ConcertState & { receivedAt: string }) | Tombstone;

// The same condition for updates and deletions: only a higher version wins.
const newerOnly = {
  ConditionExpression: 'attribute_not_exists(concertId) OR #v < :v',
  ExpressionAttributeNames: { '#v': 'version' },
};

async function putIfNewer(db: Db, tableName: string, item: CopyItem): Promise<SaveResult> {
  try {
    await db.send(
      new PutCommand({ TableName: tableName, Item: item, ...newerOnly, ExpressionAttributeValues: { ':v': item.version } }),
    );
    return 'saved';
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) return 'ignored';
    throw error;
  }
}

export function saveIfNewer(db: Db, tableName: string, state: ConcertState, receivedAt: string) {
  return putIfNewer(db, tableName, { ...state, receivedAt });
}

export function toTombstone(event: ConcertDeleted, now: Date): Tombstone {
  return {
    concertId: event.concertId,
    version: event.version,
    deleted: true,
    deletedAt: event.deletedAt,
    expiresAt: Math.floor(now.getTime() / 1000) + TOMBSTONE_DAYS * 24 * 60 * 60,
  };
}

export function saveTombstone(db: Db, tableName: string, event: ConcertDeleted, now: Date) {
  return putIfNewer(db, tableName, toTombstone(event, now));
}

// Readers never see tombstones: for them, the concert simply does not exist.
export function visibleConcert(item: CopyItem | undefined): ConcertState | undefined {
  if (!item || 'deleted' in item) return undefined;
  const { receivedAt: _receivedAt, ...state } = item;
  return state;
}

export async function readConcert(db: Db, tableName: string, concertId: string) {
  const { Item } = await db.send(new GetCommand({ TableName: tableName, Key: { concertId } }));
  return visibleConcert(Item as CopyItem | undefined);
}
