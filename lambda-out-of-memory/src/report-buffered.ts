// src/report-buffered.ts
// Please DON'T do this: the whole file ends up in memory several times.
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Context, S3Event } from 'aws-lambda';
import { CSV_HEADER, loanToCsvRow, reportKey, type Loan } from './csv.js';
import { logMemory } from './memory.js';

const s3 = new S3Client({});

export async function handler(event: S3Event, context: Context): Promise<void> {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const text = await res.Body!.transformToString(); // copy 1: the whole file as a string
    const loans = text
      .split('\n') // copy 2: an array with all lines
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Loan); // copy 3: all objects at the same time
    const csv = [CSV_HEADER, ...loans.map(loanToCsvRow)].join('\n'); // copy 4: the whole result

    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: reportKey(key),
        Body: csv,
        ContentType: 'text/csv; charset=utf-8',
      }),
    );
    logMemory('buffered', Number(context.memoryLimitInMB));
  }
}
