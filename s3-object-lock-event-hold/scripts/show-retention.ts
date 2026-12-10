// scripts/show-retention.ts
import { HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { contractKey } from "../src/retention.js";

const [bucket, contractId] = process.argv.slice(2);
if (!bucket || !contractId) {
  console.error("Usage: npm run show -- <bucket> <contract-id>");
  process.exit(1);
}

const head = await new S3Client({}).send(
  new HeadObjectCommand({ Bucket: bucket, Key: contractKey(contractId) }),
);

console.table({
  Version: head.VersionId,
  Mode: head.ObjectLockMode,
  "Event Hold": head.ObjectLockEventHold ?? "OFF",
  "Duration (days)": head.ObjectLockEventHoldDurationDays,
  "Protected until": head.ObjectLockRetainUntilDate?.toISOString(),
});
