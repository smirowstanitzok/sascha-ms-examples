// src/handler.ts
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { S3Event } from 'aws-lambda';
import type { Readable } from 'node:stream';
import { importPriceList } from './import-price-list.js';

const s3 = new S3Client({});
const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB compressed is plenty for a price list
const MAX_ROWS = Number(process.env.MAX_ROWS ?? 50_000);

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    if (record.s3.object.size > MAX_FILE_BYTES) {
      console.error(JSON.stringify({ msg: 'File too large, skipped', key, size: record.s3.object.size }));
      continue;
    }

    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const started = Date.now();
    const { items, errors } = await importPriceList(object.Body as Readable, MAX_ROWS);

    const reportKey = key.replace(/^incoming\//, 'reports/').replace(/\.xlsx$/i, '.json');
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: reportKey,
        ContentType: 'application/json',
        Body: JSON.stringify({ source: key, items, errors }, null, 2),
      }),
    );

    console.log(JSON.stringify({
      msg: 'Price list imported',
      key,
      reportKey,
      validRows: items.length,
      faultyRows: errors.length,
      durationMs: Date.now() - started,
      maxMemoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
    }));
  }
};
