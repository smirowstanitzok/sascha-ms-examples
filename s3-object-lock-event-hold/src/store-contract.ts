// src/store-contract.ts
import { PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import type { EventBridgeEvent } from "aws-lambda";
import { buildStoreInput, readLockSettings, type SignedContract } from "./retention.js";

const s3 = new S3Client({});
const settings = readLockSettings(process.env);
const bucket = process.env.BUCKET_NAME!;

export async function handler(event: EventBridgeEvent<"ContractSigned", SignedContract>) {
  const input = buildStoreInput(bucket, event.detail, settings);
  try {
    const result = await s3.send(new PutObjectCommand(input));
    console.log(JSON.stringify({ msg: "Contract archived", key: input.Key, versionId: result.VersionId }));
  } catch (error) {
    // 412: The contract is already archived, e.g. after a retry. That is not an error.
    if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 412) {
      console.log(JSON.stringify({ msg: "Contract was already archived", key: input.Key }));
      return;
    }
    throw error;
  }
}
