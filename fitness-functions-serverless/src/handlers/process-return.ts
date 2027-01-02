// src/handlers/process-return.ts
import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import { isMediaType, lateFeeInCents } from "../domain/fees.js";

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const batchItemFailures: SQSBatchResponse["batchItemFailures"] = [];
  for (const record of event.Records) {
    try {
      const msg = JSON.parse(record.body) as { loanId: string; media: unknown; daysOverdue: number };
      if (!isMediaType(msg.media)) throw new Error(`unknown media type in ${msg.loanId}`);
      const fee = lateFeeInCents(msg.media, msg.daysOverdue);
      console.log(JSON.stringify({ loanId: msg.loanId, feeCents: fee }));
    } catch (err) {
      console.error(err);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
}
