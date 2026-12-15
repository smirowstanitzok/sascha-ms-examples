// src/report-streamed.ts
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import type { Context, S3Event } from 'aws-lambda';
import { PassThrough, type Readable } from 'node:stream';
import { convertLoans } from './convert.js';
import { reportKey } from './csv.js';
import { logMemory, publishMemoryMetric } from './memory.js';

const s3 = new S3Client({});

export async function handler(event: S3Event, context: Context): Promise<void> {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const output = new PassThrough();
    const upload = new Upload({
      client: s3,
      params: { Bucket: bucket, Key: reportKey(key), Body: output, ContentType: 'text/csv; charset=utf-8' },
      partSize: 5 * 1024 * 1024, // 5 MB per part (minimum for multipart uploads)
      queueSize: 2, // at most 2 parts in memory at the same time
    });
    const uploadDone = upload.done();
    uploadDone.catch(() => undefined); // prevents an unhandled rejection if the conversion fails first

    try {
      const rows = await convertLoans(res.Body as Readable, output);
      await uploadDone;
      console.log(JSON.stringify({ msg: 'report written', key: reportKey(key), rows }));
    } catch (err) {
      output.destroy(err as Error);
      await upload.abort().catch(() => undefined);
      throw err;
    }
  }
  logMemory('streamed', Number(context.memoryLimitInMB));
  publishMemoryMetric(context.functionName, Number(context.memoryLimitInMB));
}
