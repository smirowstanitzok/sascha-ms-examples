// scripts/publish-events.ts
import { randomUUID } from 'node:crypto';
import { SQSClient, SendMessageBatchCommand } from '@aws-sdk/client-sqs';

const queueUrl = process.env.QUEUE_URL;
if (!queueUrl) {
  throw new Error('Please set QUEUE_URL');
}

const sqs = new SQSClient({});

// Two bikes, each with a complete flow in the right order
const timeline = [
  { bikeId: 'rad-017', type: 'RENTED' },
  { bikeId: 'rad-042', type: 'MAINTENANCE_STARTED' },
  { bikeId: 'rad-017', type: 'RETURNED' },
  { bikeId: 'rad-042', type: 'MAINTENANCE_DONE' },
  { bikeId: 'rad-017', type: 'RENTED' },
];

const seqByBike = new Map<string, number>();
const entries = timeline.map((step, index) => {
  const seq = (seqByBike.get(step.bikeId) ?? 0) + 1;
  seqByBike.set(step.bikeId, seq);
  const eventId = randomUUID();
  return {
    Id: String(index),
    MessageBody: JSON.stringify({ eventId, seq, at: new Date().toISOString(), ...step }),
    MessageGroupId: step.bikeId, // order applies per bike
    MessageDeduplicationId: eventId, // same ID within 5 minutes = duplicate
  };
});

const res = await sqs.send(new SendMessageBatchCommand({ QueueUrl: queueUrl, Entries: entries }));
console.log(`Sent: ${res.Successful?.length ?? 0}, failed: ${res.Failed?.length ?? 0}`);
