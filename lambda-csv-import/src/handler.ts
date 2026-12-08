// src/handler.ts
import type { Context, S3Event } from 'aws-lambda';
import type { Readable } from 'node:stream';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { createDynamoWriter } from './batch-writer.ts';
import { importCsv } from './import-csv.ts';

const s3 = new S3Client({});
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const writer = createDynamoWriter(ddb, process.env.MEDIA_TABLE!);

// Time we keep in reserve at the end for cleanup and logs.
const BUFFER_MS = 20_000;

export async function handler(event: S3Event, context: Context) {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    const abort = new AbortController();
    const timer = setTimeout(
      () => abort.abort(new Error('Time budget almost used up, import aborted')),
      Math.max(0, context.getRemainingTimeInMillis() - BUFFER_MS),
    );

    try {
      const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }), {
        abortSignal: abort.signal,
      });
      const result = await importCsv(object.Body as Readable, writer, { signal: abort.signal });
      console.log(JSON.stringify({ message: 'Import finished', bucket, key, ...result }));
    } finally {
      clearTimeout(timer);
    }
  }
}
