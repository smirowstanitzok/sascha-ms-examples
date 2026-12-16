// src/heap-snapshot.ts
import { writeHeapSnapshot } from 'node:v8';
import { createReadStream, statSync, unlinkSync } from 'node:fs';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';

const s3 = new S3Client({});
let invocations = 0;

// Writes a heap snapshot after every n-th invocation of this execution
// environment and uploads it to S3. Off unless both variables are set.
export async function maybeWriteHeapSnapshot(): Promise<string | undefined> {
  invocations += 1;
  const every = Number(process.env.HEAP_SNAPSHOT_EVERY ?? '0');
  const bucket = process.env.HEAP_SNAPSHOT_BUCKET;
  if (!bucket || !Number.isInteger(every) || every <= 0 || invocations % every !== 0) {
    return undefined;
  }

  const functionName = process.env.AWS_LAMBDA_FUNCTION_NAME ?? 'local';
  // The log stream identifies the execution environment: one folder per environment
  const environment = (process.env.AWS_LAMBDA_LOG_STREAM_NAME ?? 'local').replace(/[^\w-]/g, '_');
  const file = writeHeapSnapshot(`/tmp/heap-${invocations}.heapsnapshot`);
  const key = `heap-snapshots/${functionName}/${environment}/${String(invocations).padStart(6, '0')}.heapsnapshot`;

  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: createReadStream(file),
        ContentLength: statSync(file).size,
      }),
    );
    console.log(JSON.stringify({ msg: 'heap snapshot uploaded', key, invocations }));
    return key;
  } finally {
    unlinkSync(file);
  }
}
