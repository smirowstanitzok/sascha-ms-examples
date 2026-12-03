// src/router.ts
// Router without tenant isolation: reads SQS messages and invokes
// the tenant-isolated function asynchronously with the right TenantId.
import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import { loadKnownTenants, requireKnownTenant } from "./tenant-id";

export type InvokeForTenant = (tenantId: string, payload: unknown) => Promise<void>;

export function createRouter(invoke: InvokeForTenant, known: ReadonlySet<string>) {
  return async (event: SQSEvent): Promise<SQSBatchResponse> => {
    const batchItemFailures: SQSBatchResponse["batchItemFailures"] = [];
    for (const record of event.Records) {
      try {
        const message = JSON.parse(record.body) as { clubId?: unknown; requestedBy?: unknown };
        // Never trust the payload: check format and registry.
        const tenantId = requireKnownTenant(message.clubId, known);
        await invoke(tenantId, { kind: "recalculate", requestedBy: String(message.requestedBy ?? "queue") });
      } catch (error) {
        console.error(JSON.stringify({ message: "routing failed", messageId: record.messageId, error: String(error) }));
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }
    return { batchItemFailures };
  };
}

const lambda = new LambdaClient({});

const invokeReport: InvokeForTenant = async (tenantId, payload) => {
  await lambda.send(
    new InvokeCommand({
      FunctionName: process.env.REPORT_FUNCTION_NAME,
      InvocationType: "Event",
      TenantId: tenantId,
      Payload: Buffer.from(JSON.stringify(payload)),
    }),
  );
};

export const handler = createRouter(invokeReport, loadKnownTenants(process.env.KNOWN_TENANTS));
