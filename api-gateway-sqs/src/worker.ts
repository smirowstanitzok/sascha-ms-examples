// src/worker.ts
import type { SQSBatchItemFailure, SQSBatchResponse, SQSEvent } from "aws-lambda";
import { parseRegistration, type Registration } from "./registration.js";

export type Outcome = "new" | "already-exists";
export type Save = (registration: Registration) => Promise<Outcome>;

export function createHandler(save: Save) {
  return async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchItemFailure[] = [];

    for (const record of event.Records) {
      try {
        const registration = parseRegistration(record);
        const outcome = await save(registration);
        console.log(
          JSON.stringify({ msg: "Registration processed", registrationId: registration.registrationId, outcome }),
        );
      } catch (err) {
        // Only this one message goes back to the queue.
        // After five failed attempts it ends up in the dead letter queue.
        console.error(
          JSON.stringify({ msg: "Registration failed", messageId: record.messageId, error: String(err) }),
        );
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }

    return { batchItemFailures };
  };
}
