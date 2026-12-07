// src/registration.ts
import type { SQSRecord } from "aws-lambda";

export type Distance = "5km" | "10km";

export interface Registration {
  registrationId: string;
  name: string;
  email: string;
  distance: Distance;
  club?: string;
  receivedAt: string;
}

export class InvalidMessage extends Error {
  constructor(reason: string) {
    super(`Invalid message: ${reason}`);
    this.name = "InvalidMessage";
  }
}

const DISTANCES: readonly string[] = ["5km", "10km"];

// API Gateway has already validated the body. We check again anyway,
// because others can write to the queue too (e.g. a redrive script).
export function parseRegistration(record: SQSRecord): Registration {
  const registrationId = record.messageAttributes?.registrationId?.stringValue;
  if (!registrationId) throw new InvalidMessage("registrationId missing");

  let data: unknown;
  try {
    data = JSON.parse(record.body);
  } catch {
    throw new InvalidMessage("body is not JSON");
  }
  if (typeof data !== "object" || data === null) {
    throw new InvalidMessage("body is not an object");
  }
  const { name, email, distance, club } = data as Record<string, unknown>;
  if (typeof name !== "string" || name.trim().length < 2) {
    throw new InvalidMessage("name missing");
  }
  if (typeof email !== "string" || !email.includes("@")) {
    throw new InvalidMessage("email missing");
  }
  if (typeof distance !== "string" || !DISTANCES.includes(distance)) {
    throw new InvalidMessage("distance invalid");
  }

  return {
    registrationId,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    distance: distance as Distance,
    club: typeof club === "string" && club.trim() ? club.trim() : undefined,
    receivedAt: new Date(Number(record.attributes.SentTimestamp)).toISOString(),
  };
}
