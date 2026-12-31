// src/on-export-message.ts
// Rebuilds the export immediately or as a trailing run at the end of the window.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import type { SQSBatchItemFailure, SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { DynamoThrottleStore } from './dynamo-throttle-store.js';
import { rebuildExport, type ExportMessage } from './rebuild-export.js';
import { onTrailing } from './throttle.js';

const store = new DynamoThrottleStore(new DynamoDBClient({}), process.env.THROTTLE_TABLE!);

export const handler = async (event: SQSEvent): Promise<SQSBatchResponse> => {
  const batchItemFailures: SQSBatchItemFailure[] = [];

  for (const record of event.Records) {
    try {
      const { branchId, dueAt } = JSON.parse(record.body) as ExportMessage;
      if (dueAt === undefined) {
        const count = await rebuildExport(branchId);
        console.log(JSON.stringify({ branchId, run: 'leading', products: count }));
        continue;
      }
      const result = await onTrailing(store, `export#${branchId}`, dueAt, Date.now, async () => {
        await rebuildExport(branchId);
      });
      console.log(JSON.stringify({ branchId, run: 'trailing', result }));
    } catch (err) {
      console.error(err);
      // Redeliver only this message, not the whole batch.
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
};
