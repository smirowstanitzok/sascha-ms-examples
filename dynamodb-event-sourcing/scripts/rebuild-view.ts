// scripts/rebuild-view.ts
// Rebuilds the read table completely from the event store (e.g. after a new projection).
// Usage: EVENTS_TABLE=... VIEW_TABLE=... npx tsx scripts/rebuild-view.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { replay } from '../src/domain/bike.js';
import type { StoredEvent } from '../src/event-store.js';

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const EVENTS_TABLE = process.env.EVENTS_TABLE!;
const VIEW_TABLE = process.env.VIEW_TABLE!;

const byStream = new Map<string, StoredEvent[]>();
let startKey: Record<string, unknown> | undefined;
do {
  const res = await doc.send(new ScanCommand({ TableName: EVENTS_TABLE, ExclusiveStartKey: startKey }));
  for (const item of (res.Items ?? []) as StoredEvent[]) {
    byStream.set(item.streamId, [...(byStream.get(item.streamId) ?? []), item]);
  }
  startKey = res.LastEvaluatedKey;
} while (startKey);

for (const [streamId, events] of byStream) {
  events.sort((a, b) => a.version - b.version); // Scan returns no order
  const state = replay(events);
  await doc.send(
    new PutCommand({ TableName: VIEW_TABLE, Item: { ...state, streamId, lastVersion: events.at(-1)!.version } }),
  );
}
console.log(`Rebuilt: ${byStream.size} bikes`);
