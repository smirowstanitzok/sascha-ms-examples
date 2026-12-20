// src/recheck.ts
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import type { SQSEvent, SQSBatchResponse } from 'aws-lambda';
import { HOP_ATTRIBUTE, nextHop } from './hops.ts';

const sqs = new SQSClient({});
const QUEUE_URL = process.env.RECHECK_QUEUE_URL ?? '';

// Fictional library: has an interlibrary loan arrived yet?
async function isLoanArrived(loanId: string): Promise<boolean> {
  return loanId.endsWith('7'); // placeholder for the call to the partner
}

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const failures: SQSBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      const { loanId } = JSON.parse(record.body) as { loanId: string };
      if (await isLoanArrived(loanId)) continue;

      const hop = nextHop(record.messageAttributes);
      if (hop === null) {
        // Give up on purpose and make it visible instead of circling forever.
        console.log(JSON.stringify({ level: 'ERROR', msg: 'hop limit reached', loanId }));
        continue;
      }

      await sqs.send(
        new SendMessageCommand({
          QueueUrl: QUEUE_URL,
          MessageBody: record.body,
          DelaySeconds: 900, // 15 minutes, the SQS maximum
          MessageAttributes: {
            [HOP_ATTRIBUTE]: { DataType: 'Number', StringValue: String(hop) },
          },
        }),
      );
    } catch (error) {
      console.log(JSON.stringify({ level: 'ERROR', msg: String(error) }));
      failures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures: failures };
}
