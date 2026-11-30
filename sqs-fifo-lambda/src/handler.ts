// src/handler.ts
import type { SQSBatchResponse, SQSEvent, SQSRecord } from 'aws-lambda';
import { parseBikeEvent } from './bike-event.ts';
import { applyBikeEvent } from './bike-status.ts';
import { createDynamoStore } from './dynamo-store.ts';
import { processFifoBatch } from './fifo-batch.ts';

const store = createDynamoStore(process.env.TABLE_NAME ?? '');

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const batchItemFailures = await processFifoBatch(
    event.Records,
    async (record: SQSRecord) => {
      const bikeEvent = parseBikeEvent(record.body);
      const result = await applyBikeEvent(store, bikeEvent);
      console.log(
        JSON.stringify({
          msg: 'event processed',
          result,
          bikeId: bikeEvent.bikeId,
          seq: bikeEvent.seq,
          receiveCount: record.attributes.ApproximateReceiveCount,
        }),
      );
    },
    {
      continueOtherGroups: true,
      onError: (record, error) =>
        console.error(
          JSON.stringify({
            msg: 'event failed',
            messageId: record.messageId,
            group: record.attributes.MessageGroupId,
            receiveCount: record.attributes.ApproximateReceiveCount,
            error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
          }),
        ),
    },
  );

  return { batchItemFailures };
}
