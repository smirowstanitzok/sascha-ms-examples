// src/retention.ts
import type {
  PutObjectCommandInput,
  PutObjectRetentionCommandInput,
} from "@aws-sdk/client-s3";

export type LockMode = "GOVERNANCE" | "COMPLIANCE";

export interface LockSettings {
  mode: LockMode;
  holdDays: number;
}

export interface SignedContract {
  contractId: string;
  customerId: string;
  bikeModel: string;
  monthlyFeeCents: number;
  signedAt: string;
}

const CONTRACT_ID = /^RV-\d{4}-\d{5}$/;

// Reads mode and duration from the environment and fails early if something is missing.
export function readLockSettings(env: NodeJS.ProcessEnv): LockSettings {
  const mode = env.LOCK_MODE;
  if (mode !== "GOVERNANCE" && mode !== "COMPLIANCE") {
    throw new Error(`LOCK_MODE must be GOVERNANCE or COMPLIANCE, but is "${mode}"`);
  }
  const holdDays = Number(env.HOLD_DAYS);
  if (!Number.isInteger(holdDays) || holdDays < 1 || holdDays > 36500) {
    throw new Error(`HOLD_DAYS must be an integer between 1 and 36500, but is "${env.HOLD_DAYS}"`);
  }
  return { mode, holdDays };
}

export function contractKey(contractId: string): string {
  if (!CONTRACT_ID.test(contractId)) {
    throw new Error(`Invalid contract number: ${contractId}`);
  }
  return `contracts/${contractId}.json`;
}

// Store with event hold: protected from the first second, the clock is not running yet.
export function buildStoreInput(
  bucket: string,
  contract: SignedContract,
  settings: LockSettings,
): PutObjectCommandInput {
  return {
    Bucket: bucket,
    Key: contractKey(contract.contractId),
    Body: JSON.stringify(contract, null, 2),
    ContentType: "application/json",
    ChecksumAlgorithm: "SHA256",
    IfNoneMatch: "*",
    ObjectLockMode: settings.mode,
    ObjectLockEventHold: "ON",
    ObjectLockEventHoldDurationDays: settings.holdDays,
  };
}

// Release: event hold off. S3 sets the retain-until date to now + duration.
export function buildReleaseInput(
  bucket: string,
  contractId: string,
  versionId: string,
  mode: LockMode,
): PutObjectRetentionCommandInput {
  return {
    Bucket: bucket,
    Key: contractKey(contractId),
    VersionId: versionId,
    ChecksumAlgorithm: "SHA256",
    Retention: { Mode: mode, EventHold: "OFF" },
  };
}
