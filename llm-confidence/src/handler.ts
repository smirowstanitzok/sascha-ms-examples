// src/handler.ts
// Reads new support emails from SQS, sorts confident cases automatically
// and sends unclear cases to the review queue for humans.
import { SQSClient, SendMessageCommand } from "@aws-sdk/client-sqs";
import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import { decide } from "./confidence.js";
import { sampleLabels } from "./sampler.js";

const sqs = new SQSClient({});
const THRESHOLD = Number(process.env.THRESHOLD ?? 0.8);
const SAMPLES = Number(process.env.SAMPLES ?? 5);
const REVIEW_QUEUE_URL = process.env.REVIEW_QUEUE_URL!;
const ROUTED_QUEUE_URL = process.env.ROUTED_QUEUE_URL!;

interface SupportMail {
  mailId: string;
  text: string;
}

export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const failures: SQSBatchResponse["batchItemFailures"] = [];

  for (const record of event.Records) {
    try {
      const mail = JSON.parse(record.body) as SupportMail;
      const samples = await sampleLabels(mail.text, SAMPLES);
      const decision = decide(samples, THRESHOLD);

      const target = decision.kind === "auto" ? ROUTED_QUEUE_URL : REVIEW_QUEUE_URL;
      await sqs.send(
        new SendMessageCommand({
          QueueUrl: target,
          MessageBody: JSON.stringify({ ...mail, decision, samples }),
        }),
      );
      // Log only IDs and the decision, never the email text.
      console.log(JSON.stringify({ mailId: mail.mailId, decision }));
    } catch (error) {
      console.error(JSON.stringify({ messageId: record.messageId, error: String(error) }));
      failures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures: failures };
}
