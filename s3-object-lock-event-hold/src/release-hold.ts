// src/release-hold.ts
import { HeadObjectCommand, PutObjectRetentionCommand, S3Client } from "@aws-sdk/client-s3";
import type { EventBridgeEvent } from "aws-lambda";
import { buildReleaseInput, contractKey, readLockSettings } from "./retention.js";

interface ContractEnded {
  contractId: string;
  endedAt: string;
}

const s3 = new S3Client({});
const settings = readLockSettings(process.env);
const bucket = process.env.BUCKET_NAME!;

export async function handler(event: EventBridgeEvent<"ContractEnded", ContractEnded>) {
  const { contractId } = event.detail;
  const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: contractKey(contractId) }));

  if (head.ObjectLockEventHold !== "ON") {
    // Already released: a second call must not change anything.
    console.log(JSON.stringify({ msg: "Event hold was already off", contractId, retainUntil: head.ObjectLockRetainUntilDate }));
    return;
  }

  await s3.send(new PutObjectRetentionCommand(buildReleaseInput(bucket, contractId, head.VersionId!, settings.mode)));
  console.log(JSON.stringify({ msg: "Retention period started", contractId, versionId: head.VersionId }));
}
