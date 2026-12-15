// src/handler.ts
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { S3Event } from 'aws-lambda';
import type { Readable } from 'node:stream';
import { summarizeOrders } from './summarize.ts';

const s3 = new S3Client({});

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!object.Body) throw new Error(`Empty body for ${key}`);

    // In Lambda (Node.js) the body is a Readable stream.
    // It is not loaded into memory with transformToString().
    const summary = await summarizeOrders(object.Body as Readable, { batchSize: 25 });

    const reportKey = key.replace(/^incoming\//, 'reports/').replace(/\.json$/, '.summary.json');
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: reportKey,
        ContentType: 'application/json',
        Body: JSON.stringify(summary, null, 2),
      }),
    );

    const mb = Math.round(process.memoryUsage().rss / 1024 / 1024);
    console.log(JSON.stringify({ key, reportKey, orders: summary.orders, invalid: summary.invalid, rssMb: mb }));
  }
};
