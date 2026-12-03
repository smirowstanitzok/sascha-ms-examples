// src/report.ts
// Tenant-isolated function: creates the membership fee report of one club.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from "aws-lambda";

export interface ClubSettings {
  tenantId: string;
  displayName: string;
  monthlyFeeCents: number;
  members: number;
}

export interface RecalculateJob {
  kind: "recalculate";
  requestedBy: string;
}

// Module scope: survives between invocations of the same execution environment.
// With tenant isolation, that environment only ever serves one club.
let cachedSettings: ClubSettings | undefined;

/** Simulates an expensive load (database, S3, parameter store). */
export async function loadClubSettings(tenantId: string): Promise<ClubSettings> {
  const members = 40 + (tenantId.length * 7) % 60;
  return { tenantId, displayName: tenantId.replace(/-/g, " "), monthlyFeeCents: 1200, members };
}

export async function settingsFor(tenantId: string): Promise<ClubSettings> {
  if (cachedSettings && cachedSettings.tenantId !== tenantId) {
    // Should never happen with tenant isolation. If it does: stop loudly.
    throw new Error("Execution environment serves more than one tenant");
  }
  cachedSettings ??= await loadClubSettings(tenantId);
  return cachedSettings;
}

export function resetCacheForTests(): void {
  cachedSettings = undefined;
}

function isApiEvent(event: unknown): event is APIGatewayProxyEvent {
  return typeof event === "object" && event !== null && "httpMethod" in event;
}

export const handler = async (
  event: APIGatewayProxyEvent | RecalculateJob,
  context: Context,
): Promise<APIGatewayProxyResult | { ok: true }> => {
  const tenantId = context.tenantId;
  if (!tenantId) {
    throw new Error("Missing tenant ID – is tenant isolation enabled?");
  }
  const settings = await settingsFor(tenantId);
  const yearlyFeeCents = settings.members * settings.monthlyFeeCents * 12;

  // /tmp also belongs to this tenant only. Good place for a small cache file.
  const scratch = `/tmp/report-${tenantId}.json`;
  const runs = existsSync(scratch) ? JSON.parse(readFileSync(scratch, "utf8")).runs + 1 : 1;
  writeFileSync(scratch, JSON.stringify({ runs }));

  console.log(JSON.stringify({ message: "report created", runs, members: settings.members }));

  if (!isApiEvent(event)) {
    return { ok: true };
  }
  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      club: settings.displayName,
      members: settings.members,
      yearlyFeeEuro: yearlyFeeCents / 100,
      warmRunsInThisEnvironment: runs,
    }),
  };
};
