// src/handler.ts
import { S3Client, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import type { S3Event } from 'aws-lambda';
import { decodeS3Key, isCoverUpload, toMetaKey } from './keys.ts';

const s3 = new S3Client({});

export async function handler(event: S3Event): Promise<void> {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeS3Key(record.s3.object.key);

    // Second safeguard in code: ignore everything outside uploads/,
    // even if someone widens the trigger later.
    if (!isCoverUpload(key)) {
      console.log(JSON.stringify({ level: 'WARN', msg: 'ignored', key }));
      continue;
    }

    const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    const meta = {
      source: key,
      sizeBytes: head.ContentLength ?? 0,
      contentType: head.ContentType ?? 'unknown',
      etag: head.ETag,
      checkedAt: new Date().toISOString(),
    };

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: toMetaKey(key),
        Body: JSON.stringify(meta, null, 2),
        ContentType: 'application/json',
      }),
    );
    console.log(JSON.stringify({ level: 'INFO', msg: 'metadata written', key }));
  }
}
