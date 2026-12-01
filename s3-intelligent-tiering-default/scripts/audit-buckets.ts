// scripts/audit-buckets.ts
// Lists all general purpose buckets with their default storage class.
// Dry run by default. With --apply, sets INTELLIGENT_TIERING on matching buckets.
// Usage: node scripts/audit-buckets.ts [--prefix bike-rental-] [--apply]
import {
  GetBucketDefaultStorageClassCommand,
  ListBucketsCommand,
  PutBucketDefaultStorageClassCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const prefixIndex = args.indexOf('--prefix');
const prefix = prefixIndex >= 0 ? (args[prefixIndex + 1] ?? '') : '';

const s3 = new S3Client({ followRegionRedirects: true });

async function listBucketNames(): Promise<string[]> {
  const names: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListBucketsCommand({ ContinuationToken: token, MaxBuckets: 1000 }));
    for (const b of page.Buckets ?? []) {
      if (b.Name && b.Name.startsWith(prefix)) names.push(b.Name);
    }
    token = page.ContinuationToken;
  } while (token);
  return names;
}

async function currentDefault(bucket: string): Promise<string> {
  try {
    const res = await s3.send(new GetBucketDefaultStorageClassCommand({ Bucket: bucket }));
    return res.DefaultStorageClassConfiguration?.DefaultStorageClass ?? 'STANDARD';
  } catch (error) {
    return `ERROR: ${(error as Error).name}`;
  }
}

async function main(): Promise<void> {
  const buckets = await listBucketNames();
  console.log(`${buckets.length} bucket(s)${prefix ? ` with prefix "${prefix}"` : ''}, mode: ${apply ? 'APPLY' : 'dry run'}`);

  for (const bucket of buckets) {
    const before = await currentDefault(bucket);
    if (before !== 'STANDARD' || !apply) {
      console.log(`${bucket}: ${before}`);
      continue;
    }
    await s3.send(
      new PutBucketDefaultStorageClassCommand({
        Bucket: bucket,
        DefaultStorageClassConfiguration: { DefaultStorageClass: 'INTELLIGENT_TIERING' },
      }),
    );
    console.log(`${bucket}: STANDARD -> INTELLIGENT_TIERING`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
